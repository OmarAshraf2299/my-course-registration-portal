package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.entity.SiteSetting;
import io.khadijah.smartcoursehub.repository.SiteSettingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/** Branding text and billing settings, stored in site_settings with built-in defaults. */
@Service
public class SiteContentService {

    public static final Map<String, String> BRANDING_DEFAULTS;
    public static final Map<String, String> BILLING_DEFAULTS;

    static {
        Map<String, String> b = new LinkedHashMap<>();
        b.put("login.heading", "Welcome Back!");
        b.put("login.subtitle", "Access your courses, track your progress, and achieve your academic goals.");
        b.put("login.feature1", "Track Progress");
        b.put("login.feature2", "Manage Courses");
        b.put("login.feature3", "Collaborate");
        b.put("register.heading", "Start Your Journey");
        b.put("register.subtitle", "Join thousands of students and instructors on their path to success.");
        b.put("register.feature1", "10K+ Students");
        b.put("register.feature2", "500+ Courses");
        b.put("register.feature3", "98% Satisfaction");
        BRANDING_DEFAULTS = Collections.unmodifiableMap(b);
        Map<String, String> m = new LinkedHashMap<>();
        m.put("billing.ratePerCreditHour", "1500");
        m.put("billing.currency", "EGP");
        BILLING_DEFAULTS = Collections.unmodifiableMap(m);
    }

    private static final int MAX_LENGTH = 2000;
    private final SiteSettingRepository repository;

    public SiteContentService(SiteSettingRepository repository) {
        this.repository = repository;
    }

    /** Inserts only the keys that are missing; edited values are never overwritten. */
    @Transactional
    public void seedMissing() {
        Map<String, String> all = new LinkedHashMap<>(BRANDING_DEFAULTS);
        all.putAll(BILLING_DEFAULTS);
        all.forEach((key, value) -> {
            if (!repository.existsById(key)) repository.save(new SiteSetting(key, value, LocalDateTime.now()));
        });
    }

    @Transactional(readOnly = true)
    public Map<String, String> getBranding() {
        Map<String, String> result = new LinkedHashMap<>();
        BRANDING_DEFAULTS.forEach((key, fallback) -> result.put(key,
                repository.findById(key).map(SiteSetting::getSettingValue).orElse(fallback)));
        return result;
    }

    @Transactional
    public Map<String, String> updateBranding(Map<String, String> changes) {
        changes.forEach((key, value) -> {
            if (!BRANDING_DEFAULTS.containsKey(key)) throw new IllegalStateException("Unknown setting: " + key);
            if (value == null || value.isBlank()) throw new IllegalStateException(key + " cannot be empty");
            if (value.trim().length() > MAX_LENGTH)
                throw new IllegalStateException(key + " must be at most " + MAX_LENGTH + " characters");
        });
        changes.forEach((key, value) -> put(key, value.trim()));
        return getBranding();
    }

    @Transactional(readOnly = true)
    public String get(String key) {
        return repository.findById(key).map(SiteSetting::getSettingValue)
                .orElseGet(() -> BILLING_DEFAULTS.getOrDefault(key, BRANDING_DEFAULTS.get(key)));
    }

    @Transactional
    public void put(String key, String value) {
        SiteSetting s = repository.findById(key).orElseGet(() -> new SiteSetting(key, value, LocalDateTime.now()));
        s.setSettingValue(value);
        s.setUpdatedAt(LocalDateTime.now());
        repository.save(s);
    }
}
