package io.khadijah.smartcoursehub.repository;

import io.khadijah.smartcoursehub.entity.Users;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.Optional;

public interface UsersRepository extends JpaRepository<Users, Long>, JpaSpecificationExecutor<Users> {

    Optional<Users> findByEmail(String email);

    /** Serialises payments by the same student (double clicks, two tabs). */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT u FROM Users u WHERE u.id = :id")
    Optional<Users> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") Long id);

    boolean existsByEmail(String email);

    List<Users> findByRole(String role);

    List<Users> findByEnabled(Boolean enabled);

    List<Users> findByRoleAndEnabled(String role, Boolean enabled);
}
