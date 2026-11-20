package com.dewlane.api.service;

import com.dewlane.api.model.entity.DeviceType;
import java.util.Locale;

/**
 * Reads the browser's "User-Agent" label ("Mozilla/5.0 (iPhone; ...) Safari/...") and guesses
 * the device type, operating system and browser. Good enough for "devices registered".
 */
public final class UserAgentParser {

    public record Parsed(DeviceType type, String os, String browser) {
    }

    private UserAgentParser() {
    }

    public static Parsed parse(String userAgent) {
        String ua = userAgent == null ? "" : userAgent.toLowerCase(Locale.ROOT);
        DeviceType type = ua.contains("ipad") || ua.contains("tablet") ? DeviceType.TABLET
                : ua.contains("mobi") || ua.contains("iphone") || ua.contains("android") ? DeviceType.MOBILE
                : DeviceType.DESKTOP;
        String os = ua.contains("windows") ? "Windows"
                : ua.contains("iphone") || ua.contains("ipad") ? "iOS"
                : ua.contains("android") ? "Android"
                : ua.contains("mac os") ? "macOS"
                : ua.contains("linux") ? "Linux"
                : "Other";
        String browser = ua.contains("edg/") ? "Edge"
                : ua.contains("opr/") || ua.contains("opera") ? "Opera"
                : ua.contains("firefox") ? "Firefox"
                : ua.contains("chrome") ? "Chrome"
                : ua.contains("safari") ? "Safari"
                : ua.isBlank() ? "Unknown" : "Other";
        return new Parsed(type, os, browser);
    }
}
