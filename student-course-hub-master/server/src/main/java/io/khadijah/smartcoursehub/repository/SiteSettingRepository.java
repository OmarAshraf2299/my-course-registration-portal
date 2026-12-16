package io.khadijah.smartcoursehub.repository;

import io.khadijah.smartcoursehub.entity.SiteSetting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SiteSettingRepository extends JpaRepository<SiteSetting, String> {
}
