package com.chickenroad.service;

import com.chickenroad.api.ApiException;
import com.chickenroad.api.ApiModels.*;
import com.chickenroad.config.ChickenRoadProperties;
import com.chickenroad.engine.*;
import com.chickenroad.operator.OperatorRecord;
import com.chickenroad.operator.OperatorRegistry;
import com.chickenroad.operator.ProviderSessionStore;
import com.chickenroad.persistence.RoundDocument;
import com.chickenroad.wallet.WalletAdapter;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Coordinates player sessions, seed pairs, active rounds, history, and wallet calls.
 * Each player has an isolated lock so concurrent /step or /cashout requests are strictly serialized.
 */
@Service
public class ChickenRoadService {

    private static final Logger log = LoggerFactory.getLogger(ChickenRoadService.class);
    private static final int MAX_CLIENT_SEED_LENGTH = 64;
    private static final String ACTIVE_ROUNDS_COL = "active_rounds";
    private static final String FAIRNESS_COL = "player_fairness";
    private static final String REVEALED_SEEDS_COL = "revealed_seeds";

    private final ChickenRoadProperties properties;
    private final GameEngine engine;
    private final WalletAdapter wallet;
    private OperatorRegistry operatorRegistry;
    private ProviderSessionStore providerSessionStore;
    private MongoTemplate mongo;

    private final Map<String, PlayerSession> sessions = new ConcurrentHashMap<>();
    private final Map<String, String> revealedServerSeedsByHash = new ConcurrentHashMap<>();

    public ChickenRoadService(ChickenRoadProperties properties, WalletAdapter wallet) {
        this.properties = properties;
        this.wallet = wallet;
        this.engine = new GameEngine(
                properties.getRtp(),
                properties.getMinBet(),
                properties.getMaxBet(),
                properties.getMaxWin()
        );
    }

    @Autowired(required = false)
    public void setOperatorRegistry(OperatorRegistry operatorRegistry) {
        this.operatorRegistry = operatorRegistry;
    }

    @Autowired(required = false)
    public void setProviderSessionStore(ProviderSessionStore providerSessionStore) {
        this.providerSessionStore = providerSessionStore;
    }

    @Autowired(required = false)
    public void setMongoTemplate(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public ConfigResponse getConfig() {
        List<DifficultyInfo> diffs = Arrays.stream(Difficulty.values()).map(d -> {
            List<BigDecimal> mults = engine.getMultipliers(d);
            BigDecimal trapProb = BigDecimal.valueOf(d.getTrapSlots())
                    .divide(BigDecimal.valueOf(d.getTotalSlots()), 4, RoundingMode.HALF_UP);
            return new DifficultyInfo(
                    d.name(),
                    d.getLabel(),
                    d.getLanes(),
                    d.getSafeSlots(),
                    d.getTrapSlots(),
                    d.getTotalSlots(),
                    trapProb,
                    mults.getLast(),
                    mults
            );
        }).toList();

        return new ConfigResponse(
                properties.getRtp(),
                properties.getMinBet(),
                properties.getMaxBet(),
                properties.getMaxWin(),
                properties.getDemoStartingBalance(),
                properties.getCurrency(),
                diffs
        );
    }

    public StateResponse getState(String playerId) {
        PlayerSession session = getOrCreateSession(playerId);
        synchronized (session.lock) {
            return buildState(playerId, session);
        }
    }

    public RoundActionResponse startRound(String playerId, StartRoundRequest request) {
        if (request == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body is required");
        }
        Difficulty difficulty;
        try {
            difficulty = Difficulty.fromString(request.difficulty());
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid difficulty. Use EASY, MEDIUM, HARD, or HARDCORE.");
        }

        PlayerSession session = getOrCreateSession(playerId);
        synchronized (session.lock) {
            if (session.activeRound != null && session.activeRound.isActive()) {
                throw new ApiException(HttpStatus.CONFLICT, "Finish or cash out your active round first");
            }

            BigDecimal betAmount;
            try {
                betAmount = normalizeBet(request.betAmount());
            } catch (IllegalArgumentException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, e.getMessage());
            }

            // Prepare round first so invalid inputs never touch the wallet
            long nonce = session.nextNonce;
            RoundState round = engine.startRound(
                    playerId,
                    betAmount,
                    difficulty,
                    session.serverSeed,
                    session.serverSeedHash,
                    session.clientSeed,
                    nonce
            );

            // Debit wallet atomically before activating round
            BigDecimal balance;
            try {
                balance = wallet.debit(playerId, betAmount, round.getRoundId(), "CHICKEN_ROAD_BET");
            } catch (IllegalStateException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, e.getMessage());
            }

            session.nextNonce = nonce + 1;
            session.activeRound = round;
            persistFairness(playerId, session);
            persistActiveRound(round);

            return new RoundActionResponse(
                    balance,
                    toRoundView(round),
                    toFairnessView(session),
                    toHistoryItems(session)
            );
        }
    }

    public RoundActionResponse step(String playerId, RoundIdRequest request) {
        PlayerSession session = getOrCreateSession(playerId);
        synchronized (session.lock) {
            RoundState round = requireActiveRound(session, request);
            engine.step(round);

            BigDecimal balance = wallet.getBalance(playerId);
            if (!round.isActive()) {
                if (round.getStatus() == RoundStatus.WON_EGG && round.getPayout().compareTo(BigDecimal.ZERO) > 0) {
                    balance = wallet.credit(playerId, round.getPayout(), round.getRoundId(), "CHICKEN_ROAD_GOLDEN_EGG");
                }
                archiveRound(session, round);
            } else {
                persistActiveRound(round);
            }

            return new RoundActionResponse(
                    balance,
                    toRoundView(round),
                    toFairnessView(session),
                    toHistoryItems(session)
            );
        }
    }

    public RoundActionResponse cashOut(String playerId, RoundIdRequest request) {
        PlayerSession session = getOrCreateSession(playerId);
        synchronized (session.lock) {
            RoundState round = requireActiveRound(session, request);
            try {
                engine.cashOut(round);
            } catch (IllegalStateException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, e.getMessage());
            }

            BigDecimal balance = wallet.credit(playerId, round.getPayout(), round.getRoundId(), "CHICKEN_ROAD_CASHOUT");
            archiveRound(session, round);

            return new RoundActionResponse(
                    balance,
                    toRoundView(round),
                    toFairnessView(session),
                    toHistoryItems(session)
            );
        }
    }

    public FairnessView updateClientSeed(String playerId, ClientSeedRequest request) {
        if (request == null || request.clientSeed() == null || request.clientSeed().trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Client seed cannot be empty");
        }
        String sanitized = request.clientSeed().trim();
        if (sanitized.length() > MAX_CLIENT_SEED_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Client seed must be at most " + MAX_CLIENT_SEED_LENGTH + " characters");
        }

        PlayerSession session = getOrCreateSession(playerId);
        synchronized (session.lock) {
            if (session.activeRound != null && session.activeRound.isActive()) {
                throw new ApiException(HttpStatus.CONFLICT, "Cannot change client seed during an active round");
            }
            session.clientSeed = sanitized;
            persistFairness(playerId, session);
            return toFairnessView(session);
        }
    }

    public StateResponse rotateServerSeed(String playerId) {
        PlayerSession session = getOrCreateSession(playerId);
        synchronized (session.lock) {
            if (session.activeRound != null && session.activeRound.isActive()) {
                throw new ApiException(HttpStatus.CONFLICT, "Cannot rotate server seed during an active round");
            }

            // Reveal the old seed so all prior rounds committed to its hash can be verified independently
            revealedServerSeedsByHash.put(session.serverSeedHash, session.serverSeed);
            persistRevealedSeed(session.serverSeedHash, session.serverSeed);
            session.previousServerSeed = session.serverSeed;
            session.previousServerSeedHash = session.serverSeedHash;

            session.serverSeed = ProvablyFairRng.generateServerSeed();
            session.serverSeedHash = ProvablyFairRng.sha256Hex(session.serverSeed);
            session.nextNonce = 0;
            persistFairness(playerId, session);

            return buildState(playerId, session);
        }
    }

    public VerifyResponse verifyRound(VerifyRequest request) {
        if (request == null
                || request.serverSeed() == null || request.serverSeed().isBlank()
                || request.clientSeed() == null || request.clientSeed().isBlank()
                || request.nonce() == null || request.nonce() < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "serverSeed, clientSeed, non-negative nonce, and difficulty are required");
        }
        Difficulty difficulty;
        try {
            difficulty = Difficulty.fromString(request.difficulty());
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid difficulty");
        }

        String serverSeed = request.serverSeed().trim();
        String clientSeed = request.clientSeed().trim();
        String hash = ProvablyFairRng.sha256Hex(serverSeed);
        List<Boolean> traps = ProvablyFairRng.generateTrapMap(serverSeed, clientSeed, request.nonce(), difficulty);
        List<BigDecimal> mults = engine.getMultipliers(difficulty);

        return new VerifyResponse(hash, clientSeed, request.nonce(), difficulty.name(), traps, mults);
    }

    public StateResponse resetDemoBalance(String playerId) {
        PlayerSession session = getOrCreateSession(playerId);
        synchronized (session.lock) {
            if (session.activeRound != null && session.activeRound.isActive()) {
                throw new ApiException(HttpStatus.CONFLICT, "Finish your active round before resetting balance");
            }
            try {
                wallet.resetDemoBalance(playerId, properties.getDemoStartingBalance());
            } catch (IllegalStateException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, e.getMessage());
            }
            return buildState(playerId, session);
        }
    }

    private BigDecimal normalizeBet(BigDecimal raw) {
        if (raw == null) {
            throw new IllegalArgumentException("Bet amount is required");
        }
        BigDecimal scaled = raw.setScale(2, RoundingMode.HALF_UP);
        if (scaled.compareTo(properties.getMinBet()) < 0 || scaled.compareTo(properties.getMaxBet()) > 0) {
            throw new IllegalArgumentException(
                    "Bet must be between " + properties.getMinBet() + " and " + properties.getMaxBet()
            );
        }
        return scaled;
    }

    private RoundState requireActiveRound(PlayerSession session, RoundIdRequest request) {
        RoundState round = session.activeRound;
        if (round == null || !round.isActive()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "No active round found");
        }
        if (request != null && request.roundId() != null && !request.roundId().isBlank()
                && !round.getRoundId().equals(request.roundId())) {
            throw new ApiException(HttpStatus.CONFLICT, "Round ID does not match your active round");
        }
        return round;
    }

    private void archiveRound(PlayerSession session, RoundState round) {
        session.history.addFirst(round);
        while (session.history.size() > properties.getHistoryLimit()) {
            session.history.removeLast();
        }
        persistRound(round);
        deleteActiveRound(round.getPlayerId());
        session.activeRound = null;
    }

    private void persistActiveRound(RoundState r) {
        if (mongo == null) return;
        try {
            Document doc = new Document("_id", r.getPlayerId())
                    .append("roundId", r.getRoundId())
                    .append("difficulty", r.getDifficulty().name())
                    .append("betAmount", r.getBetAmount().toPlainString())
                    .append("serverSeed", r.getServerSeed())
                    .append("serverSeedHash", r.getServerSeedHash())
                    .append("clientSeed", r.getClientSeed())
                    .append("nonce", r.getNonce())
                    .append("trapMap", r.getTrapMap())
                    .append("currentStep", r.getCurrentStep())
                    .append("currentMultiplier", r.getCurrentMultiplier().toPlainString())
                    .append("startedAt", Date.from(r.getStartedAt()));
            mongo.save(doc, ACTIVE_ROUNDS_COL);
        } catch (Exception e) {
            log.warn("[ChickenRoadService] Failed to persist active round {}: {}", r.getRoundId(), e.getMessage());
        }
    }

    private void deleteActiveRound(String playerId) {
        if (mongo == null) return;
        try {
            mongo.remove(Query.query(Criteria.where("_id").is(playerId)), ACTIVE_ROUNDS_COL);
        } catch (Exception e) {
            log.warn("[ChickenRoadService] Failed to delete active round for {}: {}", playerId, e.getMessage());
        }
    }

    private void persistFairness(String playerId, PlayerSession s) {
        if (mongo == null) return;
        try {
            Document doc = new Document("_id", playerId)
                    .append("serverSeed", s.serverSeed)
                    .append("serverSeedHash", s.serverSeedHash)
                    .append("clientSeed", s.clientSeed)
                    .append("nextNonce", s.nextNonce)
                    .append("previousServerSeed", s.previousServerSeed)
                    .append("previousServerSeedHash", s.previousServerSeedHash)
                    .append("updatedAt", new Date());
            mongo.save(doc, FAIRNESS_COL);
        } catch (Exception e) {
            log.warn("[ChickenRoadService] Failed to persist fairness for {}: {}", playerId, e.getMessage());
        }
    }

    private void persistRevealedSeed(String hash, String seed) {
        if (mongo == null) return;
        try {
            mongo.save(new Document("_id", hash).append("serverSeed", seed).append("revealedAt", new Date()),
                    REVEALED_SEEDS_COL);
        } catch (Exception e) {
            log.warn("[ChickenRoadService] Failed to persist revealed seed: {}", e.getMessage());
        }
    }

    private String lookupRevealedSeed(String hash) {
        if (hash == null) return null;
        String cached = revealedServerSeedsByHash.get(hash);
        if (cached != null) return cached;
        if (mongo != null) {
            try {
                Document d = mongo.findById(hash, Document.class, REVEALED_SEEDS_COL);
                if (d != null && d.getString("serverSeed") != null) {
                    String seed = d.getString("serverSeed");
                    revealedServerSeedsByHash.put(hash, seed);
                    return seed;
                }
            } catch (Exception e) {
                log.warn("[ChickenRoadService] Failed to lookup revealed seed: {}", e.getMessage());
            }
        }
        return null;
    }

    private void persistRound(RoundState round) {
        if (mongo == null) return;
        try {
            RoundDocument doc = new RoundDocument();
            doc.setRoundId(round.getRoundId());
            doc.setPlayerId(round.getPlayerId());
            doc.setDifficulty(round.getDifficulty().name());
            doc.setBetAmount(round.getBetAmount());
            doc.setStatus(round.getStatus().name());
            doc.setStepsCleared(round.getCurrentStep());
            doc.setTotalLanes(round.getDifficulty().getLanes());
            doc.setMultiplier(round.getStatus() == RoundStatus.BUSTED ? BigDecimal.ZERO.setScale(2) : round.getCurrentMultiplier());
            doc.setPayout(round.getPayout());
            doc.setProfit(round.getPayout().subtract(round.getBetAmount()).setScale(2, RoundingMode.HALF_UP));
            doc.setTrapMap(round.getTrapMap());
            doc.setServerSeedHash(round.getServerSeedHash());
            doc.setClientSeed(round.getClientSeed());
            doc.setNonce(round.getNonce());
            doc.setStartedAt(round.getStartedAt());
            doc.setFinishedAt(round.getFinishedAt());
            mongo.save(doc);
        } catch (Exception e) {
            log.warn("[ChickenRoadService] Failed to persist round {}: {}", round.getRoundId(), e.getMessage());
        }
    }

    private PlayerSession getOrCreateSession(String playerId) {
        return sessions.computeIfAbsent(playerId, id -> {
            PlayerSession session = new PlayerSession();
            if (mongo != null) {
                try {
                    Document f = mongo.findById(id, Document.class, FAIRNESS_COL);
                    if (f != null && f.getString("serverSeed") != null) {
                        session.serverSeed = f.getString("serverSeed");
                        session.serverSeedHash = f.getString("serverSeedHash");
                        session.clientSeed = f.getString("clientSeed");
                        Number n = f.get("nextNonce", Number.class);
                        session.nextNonce = n != null ? n.longValue() : 0L;
                        session.previousServerSeed = f.getString("previousServerSeed");
                        session.previousServerSeedHash = f.getString("previousServerSeedHash");
                    } else {
                        persistFairness(id, session);
                    }

                    Document ar = mongo.findById(id, Document.class, ACTIVE_ROUNDS_COL);
                    if (ar != null && ar.getString("roundId") != null) {
                        Difficulty diff = Difficulty.fromString(ar.getString("difficulty"));
                        @SuppressWarnings("unchecked")
                        List<Boolean> traps = (List<Boolean>) ar.get("trapMap");
                        Date started = ar.getDate("startedAt");
                        RoundState restored = new RoundState(
                                ar.getString("roundId"),
                                id,
                                diff,
                                new BigDecimal(ar.getString("betAmount")),
                                engine.getMultipliers(diff),
                                ar.getString("serverSeed"),
                                ar.getString("serverSeedHash"),
                                ar.getString("clientSeed"),
                                ar.get("nonce", Number.class).longValue(),
                                List.copyOf(traps),
                                started != null ? started.toInstant() : Instant.now()
                        );
                        restored.setCurrentStep(ar.getInteger("currentStep", 0));
                        restored.setCurrentMultiplier(new BigDecimal(ar.getString("currentMultiplier")));
                        session.activeRound = restored;
                        log.info("[ChickenRoadService] Restored active round {} for {} from MongoDB", restored.getRoundId(), id);
                    }
                } catch (Exception e) {
                    log.warn("[ChickenRoadService] Mongo session restore fallback for {}: {}", id, e.getMessage());
                }
            }
            return session;
        });
    }

    private StateResponse buildState(String playerId, PlayerSession session) {
        String displayName = null;
        String operatorId = null;
        String cashierUrl = null;
        String closeUrl = null;
        if (operatorRegistry != null && OperatorRegistry.isOperatorPlayer(playerId)) {
            Optional<OperatorRegistry.PlayerRef> refOpt = operatorRegistry.findPlayer(playerId);
            if (refOpt.isPresent()) {
                OperatorRegistry.PlayerRef ref = refOpt.get();
                displayName = ref.displayName();
                operatorId = ref.operatorId();
                Optional<OperatorRecord> opOpt = operatorRegistry.find(ref.operatorId());
                if (opOpt.isPresent() && opOpt.get().getCashierUrl() != null) {
                    String base = opOpt.get().getCashierUrl();
                    String sep = base.contains("?") ? "&" : "?";
                    cashierUrl = base + sep + "playerId=" + URLEncoder.encode(ref.externalId(), StandardCharsets.UTF_8);
                }
            }
        }
        if (providerSessionStore != null) {
            closeUrl = providerSessionStore.find(playerId)
                    .map(ProviderSessionStore.ProviderSession::closeUrl)
                    .orElse(null);
        }
        return new StateResponse(
                playerId,
                displayName,
                operatorId,
                cashierUrl,
                closeUrl,
                wallet.getBalance(playerId),
                properties.getCurrency(),
                session.activeRound != null && session.activeRound.isActive()
                        ? toRoundView(session.activeRound)
                        : null,
                toFairnessView(session),
                loadHistory(playerId, session)
        );
    }

    private FairnessView toFairnessView(PlayerSession session) {
        boolean canChange = session.activeRound == null || !session.activeRound.isActive();
        return new FairnessView(
                session.serverSeedHash,
                session.clientSeed,
                session.nextNonce,
                session.previousServerSeed,
                session.previousServerSeedHash,
                canChange
        );
    }

    private RoundView toRoundView(RoundState round) {
        boolean revealTraps = !round.isActive();
        String revealedSeed = lookupRevealedSeed(round.getServerSeedHash());
        return new RoundView(
                round.getRoundId(),
                round.getDifficulty().name(),
                round.getBetAmount(),
                round.getStatus(),
                round.getCurrentStep(),
                round.getDifficulty().getLanes(),
                round.getBustLane(),
                round.getCurrentMultiplier(),
                round.getNextMultiplier(),
                round.getPayout(),
                round.getPotentialPayout(properties.getMaxWin()),
                round.getMultipliers(),
                revealTraps ? round.getTrapMap() : null,
                round.getServerSeedHash(),
                revealedSeed,
                round.getClientSeed(),
                round.getNonce(),
                round.getStartedAt(),
                round.getFinishedAt()
        );
    }

    private List<HistoryItem> toHistoryItems(PlayerSession session) {
        if (!session.history.isEmpty()) {
            return session.history.stream().map(r -> new HistoryItem(
                    r.getRoundId(),
                    r.getDifficulty().name(),
                    r.getBetAmount(),
                    r.getStatus(),
                    r.getCurrentStep(),
                    r.getDifficulty().getLanes(),
                    r.getStatus() == RoundStatus.BUSTED ? BigDecimal.ZERO.setScale(2) : r.getCurrentMultiplier(),
                    r.getPayout(),
                    r.getPayout().subtract(r.getBetAmount()).setScale(2, RoundingMode.HALF_UP),
                    r.getServerSeedHash(),
                    lookupRevealedSeed(r.getServerSeedHash()),
                    r.getClientSeed(),
                    r.getNonce(),
                    r.getFinishedAt()
            )).toList();
        }
        return List.of();
    }

    private List<HistoryItem> loadHistory(String playerId, PlayerSession session) {
        if (mongo != null && session.history.isEmpty()) {
            try {
                Query q = Query.query(Criteria.where("playerId").is(playerId))
                        .with(Sort.by(Sort.Direction.DESC, "finishedAt"))
                        .limit(properties.getHistoryLimit());
                List<RoundDocument> docs = mongo.find(q, RoundDocument.class);
                if (!docs.isEmpty()) {
                    return docs.stream().map(d -> new HistoryItem(
                            d.getRoundId(),
                            d.getDifficulty(),
                            d.getBetAmount(),
                            RoundStatus.valueOf(d.getStatus()),
                            d.getStepsCleared(),
                            d.getTotalLanes(),
                            d.getMultiplier(),
                            d.getPayout(),
                            d.getProfit(),
                            d.getServerSeedHash(),
                            lookupRevealedSeed(d.getServerSeedHash()),
                            d.getClientSeed(),
                            d.getNonce(),
                            d.getFinishedAt()
                    )).toList();
                }
            } catch (Exception e) {
                log.warn("[ChickenRoadService] Failed to load round history from Mongo: {}", e.getMessage());
            }
        }
        return toHistoryItems(session);
    }

    private static final class PlayerSession {
        final Object lock = new Object();
        String serverSeed;
        String serverSeedHash;
        String clientSeed;
        long nextNonce;
        String previousServerSeed;
        String previousServerSeedHash;
        RoundState activeRound;
        final Deque<RoundState> history = new ArrayDeque<>();

        PlayerSession() {
            this.serverSeed = ProvablyFairRng.generateServerSeed();
            this.serverSeedHash = ProvablyFairRng.sha256Hex(this.serverSeed);
            this.clientSeed = ProvablyFairRng.generateDefaultClientSeed();
            this.nextNonce = 0;
        }
    }
}
