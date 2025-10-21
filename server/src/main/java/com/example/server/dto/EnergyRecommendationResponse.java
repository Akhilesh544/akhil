package com.example.server.dto;

public class EnergyRecommendationResponse {
    private String recommendation;

    public EnergyRecommendationResponse() {}

    public EnergyRecommendationResponse(String recommendation) {
        this.recommendation = recommendation;
    }

    public String getRecommendation() { return recommendation; }
    public void setRecommendation(String recommendation) { this.recommendation = recommendation; }
}
