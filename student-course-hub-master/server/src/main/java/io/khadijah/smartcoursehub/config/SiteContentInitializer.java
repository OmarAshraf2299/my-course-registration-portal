package io.khadijah.smartcoursehub.config;

import io.khadijah.smartcoursehub.service.SiteContentService;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Seeds missing site settings on start-up. Kept apart from DataInitializer (which tests replace)
 * so the defaults exist in every environment, including the test database.
 */
@Component
@Order(1)
public class SiteContentInitializer implements ApplicationRunner {
    private final SiteContentService content;

    public SiteContentInitializer(SiteContentService content) {
        this.content = content;
    }

    @Override
    public void run(ApplicationArguments args) {
        content.seedMissing();
    }
}
