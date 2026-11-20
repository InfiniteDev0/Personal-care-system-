package com.dewlane.api.dto.user;

import com.dewlane.api.model.entity.DeviceType;
import com.dewlane.api.model.entity.UserDevice;
import java.time.Instant;

public record DeviceResponse(DeviceType type, String os, String browser, Instant firstSeen, Instant lastSeen) {

    public static DeviceResponse from(UserDevice d) {
        return new DeviceResponse(d.getDeviceType(), d.getOs(), d.getBrowser(), d.getFirstSeen(), d.getLastSeen());
    }
}
