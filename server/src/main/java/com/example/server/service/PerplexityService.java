package com.example.server.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.apache.http.HttpResponse;
import org.apache.http.client.HttpClient;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.entity.StringEntity;
import org.apache.http.impl.client.HttpClients;
import org.apache.http.util.EntityUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class PerplexityService {
    private static final Logger log = LoggerFactory.getLogger(PerplexityService.class);
    private static final String PERPLEXITY_API_URL = "https://api.perplexity.ai/chat/completions";
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${perplexity.api.key}")
    private String apiKey;

    public String generateContent(String prompt) {
        try {
            HttpClient httpClient = HttpClients.createDefault();
            HttpPost request = new HttpPost(PERPLEXITY_API_URL);
            request.setHeader("Content-Type", "application/json");
            request.setHeader("Authorization", "Bearer " + apiKey);

            ObjectNode requestBody = objectMapper.createObjectNode();
            requestBody.put("model", "sonar");
            ObjectNode message = objectMapper.createObjectNode();
            message.put("role", "user");
            message.put("content", prompt);
            requestBody.putArray("messages").add(message);

            request.setEntity(new StringEntity(requestBody.toString()));

            HttpResponse response = httpClient.execute(request);
            String responseBody = EntityUtils.toString(response.getEntity());
            log.info("API Response: " + responseBody);
            log.info("Request Body: " + requestBody.toString());
            log.info("Response Status: " + response.getStatusLine().getStatusCode());

            JsonNode jsonResponse = objectMapper.readTree(responseBody);
            if (jsonResponse.has("error")) {
                throw new RuntimeException("API Error: " + jsonResponse.path("error").path("message").asText());
            }
            return jsonResponse
                    .path("choices")
                    .path(0)
                    .path("message")
                    .path("content")
                    .asText();
        } catch (Exception e) {
            log.error("Error calling Perplexity API: {}", e.getMessage(), e);
            return "I apologize, but I encountered an error while processing your request. Please check your API key and try again.";
        }
    }
}