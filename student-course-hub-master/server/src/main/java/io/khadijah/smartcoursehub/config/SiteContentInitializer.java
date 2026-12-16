package io.khadijah.smartcoursehub.config;

import io.khadijah.smartcoursehub.service.BillingService;
import io.khadijah.smartcoursehub.service.SiteContentService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
    private static final Logger log = LoggerFactory.getLogger(SiteContentInitializer.class);
    private final SiteContentService content;
    private final BillingService billing;

    public SiteContentInitializer(SiteContentService content, BillingService billing) {
        this.content = content;
        this.billing = billing;
    }

    @Override
    public void run(ApplicationArguments args) {
        content.seedMissing();
        // Existing enrollments (from before billing existed) start Unpaid with 2 free lectures.
        int created = billing.backfillExistingEnrollments();
        if (created > 0) log.info("Billing: created {} tuition charge(s) for existing enrollments", created);
    }
}
