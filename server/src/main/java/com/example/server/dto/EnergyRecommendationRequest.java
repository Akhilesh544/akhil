package com.example.server.dto;

public class EnergyRecommendationRequest {
    private String location;
    private String usageType;
    private String systemType;
    private double size;
    private double generation;
    private double savings;
    private double cost;
    private double payback;

    public EnergyRecommendationRequest() {}

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getUsageType() { return usageType; }
    public void setUsageType(String usageType) { this.usageType = usageType; }

    public String getSystemType() { return systemType; }
    public void setSystemType(String systemType) { this.systemType = systemType; }

    public double getSize() { return size; }
    public void setSize(double size) { this.size = size; }

    public double getGeneration() { return generation; }
    public void setGeneration(double generation) { this.generation = generation; }

    public double getSavings() { return savings; }
    public void setSavings(double savings) { this.savings = savings; }

    public double getCost() { return cost; }
    public void setCost(double cost) { this.cost = cost; }

    public double getPayback() { return payback; }
    public void setPayback(double payback) { this.payback = payback; }
}
