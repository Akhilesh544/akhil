package com.example.server.controller;



import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.server.service.PerplexityService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class EnergyRecommendationController {
    private static final Logger log = LoggerFactory.getLogger(EnergyRecommendationController.class);
    private final PerplexityService perplexityService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    public EnergyRecommendationController(PerplexityService perplexityService) {
        this.perplexityService = perplexityService;
    }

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
                // Also include the raw analysis/response text so the frontend or LM Studio can show it
                ObjectNode out = objectMapper.createObjectNode();
                out.set("geoData", geoData);
                out.put("analysis", response);
                return out;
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
    public Object energyRecommendation(@RequestBody Object request) {
        try {
            // Build a precise prompt asking the LM to return a single JSON object matching the frontend shape
            String prompt = "You are an expert energy systems analyst. Based on the provided geo-data and usage, return ONE JSON object with the following fields exactly: \n" +
                "{\n" +
                "  \"source\": \"solar|wind|hydro|hybrid|grid\",\n" +
                "  \"efficiency\": <number>,\n" +
                "  \"costSavings\": <number>,\n" +
                "  \"roiYears\": <number>,\n" +
                "  \"co2Reduction\": <number>,\n" +
                "  \"initialCost\": <number>,\n" +
                "  \"reasoning\": \"<string>\",\n" +
                "  \"resourceScore\": <number>,\n" +
                "  \"viableSources\": [ { \"source\": \"<source>\", \"viable\": <boolean>, \"score\": <number>, \"efficiency\": <number> } ]\n" +
                "}\n\n" +
                "Respond ONLY with valid JSON and nothing else also dont tell hybrid and all for household its practicllly imposssible for household to have evrything tell one upto mark thing so its perfect and realistic tell recommendation only in rupees. Use the following data for analysis:\n" +
                objectMapper.writeValueAsString(request);

            String lmResponse = perplexityService.generateContent(prompt);
            log.info("LM recommendation raw response: " + lmResponse);

            // Extract JSON
            int s = lmResponse.indexOf('{');
            int e = lmResponse.lastIndexOf('}') + 1;
            if (s >= 0 && e > s) {
                String json = lmResponse.substring(s, e);
                JsonNode rec = objectMapper.readTree(json);
                return rec;
            } else {
                throw new RuntimeException("LM did not return valid JSON recommendation");
            }
        } catch (Exception ex) {
            log.error("Error generating energy recommendation", ex);
            ObjectNode err = objectMapper.createObjectNode();
            err.put("error", "Failed to generate recommendation: " + ex.getMessage());
            return err;
        }
    }

    @GetMapping("/health")
    public String health() {
        return "OK";
    }
}
