package com.chickenroad;

import com.chickenroad.config.ChickenRoadProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@EnableConfigurationProperties(ChickenRoadProperties.class)
public class ChickenRoadApplication {

    public static void main(String[] args) {
        SpringApplication.run(ChickenRoadApplication.class, args);
    }
}
