package com.dewlane.api.service;

import com.dewlane.api.model.entity.UserDevice;
import com.dewlane.api.repository.jpa.UserDeviceRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Remembers every device a customer logs in from. The Next.js site sends a random,
 * stable X-Device-Id per browser; without one we fall back to a fingerprint of the User-Agent.
 */
@Service
@RequiredArgsConstructor
public class DeviceService {

    private final UserDeviceRepository devices;

    public void recordLogin(Long userId, String userAgent, String deviceId) {
        String id = deviceId != null && deviceId.matches("^[A-Za-z0-9_-]{8,64}$") ? deviceId : "ua-" + fingerprint(userAgent);
        UserAgentParser.Parsed ua = UserAgentParser.parse(userAgent);
        Instant now = Instant.now();
        UserDevice device = devices.findByUserIdAndDeviceId(userId, id).orElseGet(() -> {
            UserDevice d = new UserDevice();
            d.setUserId(userId);
            d.setDeviceId(id);
            d.setFirstSeen(now);
            return d;
        });
        device.setDeviceType(ua.type());
        device.setOs(ua.os());
        device.setBrowser(ua.browser());
        device.setLastSeen(now);
        devices.save(device);
    }

    private static String fingerprint(String userAgent) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256")
                    .digest((userAgent == null ? "" : userAgent).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash, 0, 12);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
