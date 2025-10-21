package com.example.server.controller;

import com.example.server.service.PerplexityService;
import org.springframework.web.bind.annotation.*;
import com.example.server.dto.ChatRequest;
import com.example.server.dto.ChatResponse;
import com.example.server.dto.EnergyRecommendationRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import java.util.Arrays;

@RestController
@RequestMapping("/api/chat")
@CrossOrigin(origins = "*")
public class ChatController {
    private static final Logger log = LoggerFactory.getLogger(ChatController.class);
    private final PerplexityService perplexityService;

    @Autowired
    public ChatController(PerplexityService perplexityService) {
        this.perplexityService = perplexityService;
    }
    
    @GetMapping("/health")
    public String health() {
        return "Perplexity AI Service is ready";
    }

    @PostMapping
    public ChatResponse chat(@RequestBody ChatRequest request) {
        if (log.isDebugEnabled()) {
            int msgCount = request.getMessages() == null ? 0 : request.getMessages().size();
            log.debug("Received /api/chat request: messagesCount={}", msgCount);
        }

        String prompt = request.getMessages().get(request.getMessages().size() - 1).getContent();
        prompt = "You are an AI assistant specializing in renewable energy solutions. " +
                "Provide detailed advice about energy efficiency, sustainability, and renewable energy options. " +
                "Question: " + prompt;

        String responseText = perplexityService.generateContent(prompt);

        ChatResponse response = new ChatResponse();
        ChatResponse.Choice choice = new ChatResponse.Choice();
        ChatResponse.Message message = new ChatResponse.Message();
        message.setRole("assistant");
        message.setContent(responseText);
        choice.setMessage(message);
        response.setChoices(Arrays.asList(choice));

        return response;
    }

    @PostMapping("/energy-recommendation")
    public ChatResponse energyRecommendation(@RequestBody EnergyRecommendationRequest req) {
        String prompt = String.format(
            "You are an energy expert. Based on the following information, provide a detailed recommendation for a renewable energy system:\n" +
            "Location: %s\n" +
            "Usage Type: %s\n" +
            "System Type: %s\n" +
            "System Size: %.2f kW\n" +
            "Monthly Generation: %.2f kWh\n" +
            "Monthly Savings: ₹%.2f\n" +
            "Total System Cost: ₹%.2f\n" +
            "Payback Period: %.2f years\n\n" +
            "Generate a detailed paragraph recommending this renewable energy system. Include information about benefits, savings, and environmental impact.",
            req.getLocation(), req.getUsageType(), req.getSystemType(), req.getSize(), 
            req.getGeneration(), req.getSavings(), req.getCost(), req.getPayback()
        );

        String responseText = perplexityService.generateContent(prompt);

        ChatResponse response = new ChatResponse();
        ChatResponse.Choice choice = new ChatResponse.Choice();
        ChatResponse.Message message = new ChatResponse.Message();
        message.setRole("assistant");
        message.setContent(responseText);
        choice.setMessage(message);
        response.setChoices(Arrays.asList(choice));

        return response;
    }
}