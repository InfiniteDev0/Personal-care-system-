package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.UserDevice;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserDeviceRepository extends JpaRepository<UserDevice, Long> {

    Optional<UserDevice> findByUserIdAndDeviceId(Long userId, String deviceId);

    List<UserDevice> findByUserIdOrderByLastSeenDesc(Long userId);

    long countByUserId(Long userId);

    @org.springframework.transaction.annotation.Transactional
    long deleteByDeviceId(String deviceId);
}
