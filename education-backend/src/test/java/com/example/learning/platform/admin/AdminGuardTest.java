package com.example.learning.platform.admin;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.platform.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class AdminGuardTest {

    private static UserPrincipal actor(UserRole role) {
        return new UserPrincipal(UUID.randomUUID(), "actor", "a@example.test", "Actor", "x", role,
                List.of(), true);
    }

    private static User user(UserRole role) {
        return User.builder().id(UUID.randomUUID()).username("u").role(role).build();
    }

    @Test
    void adminCannotTouchAdminsOrGrantAdmin() {
        UserPrincipal admin = actor(UserRole.ADMIN);
        assertThrows(ResponseStatusException.class, () -> AdminController.checkCanManage(admin, user(UserRole.SUPER_ADMIN), null));
        assertThrows(ResponseStatusException.class, () -> AdminController.checkCanManage(admin, user(UserRole.ADMIN), UserRole.STUDENT));
        assertThrows(ResponseStatusException.class, () -> AdminController.checkCanManage(admin, user(UserRole.STUDENT), UserRole.ADMIN));
        assertDoesNotThrow(() -> AdminController.checkCanManage(admin, user(UserRole.TEACHER), UserRole.STUDENT));
    }

    @Test
    void superAdminCanManageAdminsButNobodyEditsThemselves() {
        UserPrincipal sa = actor(UserRole.SUPER_ADMIN);
        assertDoesNotThrow(() -> AdminController.checkCanManage(sa, user(UserRole.ADMIN), UserRole.TEACHER));
        User self = User.builder().id(sa.getId()).role(UserRole.SUPER_ADMIN).build();
        assertThrows(IllegalArgumentException.class, () -> AdminController.checkCanManage(sa, self, null));
    }
}
