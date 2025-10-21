package com.example.server.controller;

import org.springframework.web.bind.annotation.*;
import com.example.server.dto.EnergyRecommendationRequest;
import com.example.server.dto.EnergyRecommendationResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.util.Random;
import com.example.server.service.PerplexityService;
import org.springframework.beans.factory.annotation.Autowired;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class EnergyRecommendationController {
    private static final Logger log = LoggerFactory.getLogger(EnergyRecommendationController.class);
    private final Random random = new Random();
    private final PerplexityService perplexityService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    public EnergyRecommendationController(PerplexityService perplexityService) {
        this.perplexityService = perplexityService;
    }

    private static final String[] RECOMMENDATION_TEMPLATES = {
        "Based on your location in %s, installing a %.2f kW %s system is an excellent choice for %s. This system will generate approximately %.2f kWh monthly, leading to savings of ₹%.2f per month. With a total investment of ₹%.2f, you'll see a return on investment in %.2f years while significantly reducing your carbon footprint.",
        "The proposed %.2f kW %s system in %s is perfectly suited for your %s needs. You can expect monthly energy generation of %.2f kWh and save ₹%.2f monthly on your electricity bills. The system cost of ₹%.2f will be recovered in %.2f years through these substantial savings.",
        "For your %s in %s, we recommend a %.2f kW %s system that offers exceptional value. With monthly generation of %.2f kWh and savings of ₹%.2f, this system represents a smart investment of ₹%.2f with a reasonable payback period of %.2f years.",
        "Installing a %.2f kW %s system at your %s location in %s is a wise decision. The system will generate %.2f kWh monthly, resulting in monthly savings of ₹%.2f. The total investment of ₹%.2f will be recovered in %.2f years, making it an environmentally and financially sound choice."
    };

    @PostMapping("/geo-data")
    public Object geoData(@RequestBody Object request) {
        try {
            JsonNode jsonNode = objectMapper.valueToTree(request);
            String location = jsonNode.get("location").asText();
            log.info("Processing request for location: " + location);

            String prompt = "You are a geo-data expert specializing in renewable energy analysis. " +
                "Given a location, you provide accurate estimates of:\n" +
                "- Average sunlight hours per day (0-12 range, considering seasonal variations)\n" +
                "- Average wind speed in km/h (typical for that region)\n" +
                "- Annual rainfall in mm\n" +
                "- Government subsidy rate for renewable energy in that region (0-100%)\n" +
                "- Electricity Board (EB) cost per unit in ₹ (Indian Rupees)\n\n" +
                "Provide realistic data based on the location's climate, geography, and regional policies.\n" +
                "If it's an Indian location, use actual state-specific subsidy rates and EB costs.\n" +
                "Respond ONLY with valid JSON in this exact format:\n" +
                "{\n" +
                "  \"sunlightHours\": <number>,\n" +
                "  \"windSpeed\": <number>,\n" +
                "  \"rainfall\": <number>,\n" +
                "  \"subsidyRate\": <number>,\n" +
                "  \"gridCost\": <number>\n" +
                "}\n\n" +
                "Location: " + location;

            String response = perplexityService.generateContent(prompt);
            log.info("Raw API response: " + response);

            // Extract JSON from response
            int start = response.indexOf('{');
            int end = response.lastIndexOf('}') + 1;
            if (start >= 0 && end > start) {
                String jsonStr = response.substring(start, end);
                log.info("Extracted JSON response: " + jsonStr);
                JsonNode geoData = objectMapper.readTree(jsonStr);
                return objectMapper.createObjectNode().set("geoData", geoData);
            } else {
                log.error("Invalid JSON response: " + response);
                throw new RuntimeException("Invalid JSON response from API");
            }
        } catch (Exception e) {
            log.error("Error fetching geo data", e);
            JsonNode error = objectMapper.createObjectNode()
                .put("message", e.getMessage())
                .put("type", e.getClass().getSimpleName());
            return objectMapper.createObjectNode()
                .set("error", error);
        }
    }

    @PostMapping("/energy-recommendation")
    public EnergyRecommendationResponse energyRecommendation(@RequestBody EnergyRecommendationRequest req) {
        String template = RECOMMENDATION_TEMPLATES[random.nextInt(RECOMMENDATION_TEMPLATES.length)];
        
        String recommendation = String.format(template,
            req.getLocation(),
            req.getSize(),
            req.getSystemType(),
            req.getUsageType(),
            req.getGeneration(),
            req.getSavings(),
            req.getCost(),
            req.getPayback());

        if (log.isDebugEnabled()) {
            log.debug("/api/energy-recommendation response: {}", recommendation);
        }

        return new EnergyRecommendationResponse(recommendation);
    }

    @GetMapping("/health")
    public String health() {
        return "OK";
    }
}
