package com.lockin.security;

import com.lockin.entity.UserEntity;
import com.lockin.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Records when someone last used the app. Writes at most once an hour per person,
 * so normal requests don't each hit the database. If the account was scheduled for
 * deletion, the first request writes straight away, which cancels the deletion.
 */
@Component
public class ActivityTracker {

    private static final Logger log = LoggerFactory.getLogger(ActivityTracker.class);
    private static final long EVERY_MS = 60 * 60 * 1000L;

    private final UserRepository userRepository;
    private final Map<UUID, Long> lastWrite = new ConcurrentHashMap<>();

    public ActivityTracker(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public void seen(UserEntity user) {
        long now = System.currentTimeMillis();
        Long prev = lastWrite.get(user.getId());
        boolean scheduled = user.getDeletionScheduledAt() != null;
        if (!scheduled && prev != null && now - prev < EVERY_MS) return;
        lastWrite.put(user.getId(), now);
        try {
            userRepository.touch(user.getId());
        } catch (Exception e) {
            log.warn("Could not record activity for {}: {}", user.getId(), e.getMessage());
        }
    }
}
