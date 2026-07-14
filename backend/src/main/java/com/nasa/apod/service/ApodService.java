package com.nasa.apod.service;

import com.nasa.apod.model.ApodResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;

@Service
public class ApodService {

    @Value("${nasa.api.key:wxHNpFylmxNpb1B9fyUrIDCjpXbZlO0d7dGw5vK2}")
    private String apiKey;

    @Value("${nasa.api.url:https://api.nasa.gov/planetary/apod}")
    private String apiUrl;

    private final RestTemplate restTemplate;

    public ApodService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public ApodResponse getApodByDate(String date) {
        validateDate(date);

        String url = UriComponentsBuilder.fromHttpUrl(apiUrl)
                .queryParam("api_key", apiKey)
                .queryParam("date", date)
                .toUriString();

        try {
            return restTemplate.getForObject(url, ApodResponse.class);
        } catch (Exception e) {
            throw new RuntimeException("Failed to fetch data from NASA API: " + e.getMessage());
        }
    }

    private void validateDate(String dateStr) {
        try {
            LocalDate date = LocalDate.parse(dateStr);
            if (date.isAfter(LocalDate.now())) {
                throw new IllegalArgumentException("Date cannot be in the future.");
            }
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid date format. Please use YYYY-MM-DD.");
        }
    }
}
