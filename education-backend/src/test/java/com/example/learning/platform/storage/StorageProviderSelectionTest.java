package com.example.learning.platform.storage;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

import static org.assertj.core.api.Assertions.assertThat;

class StorageProviderSelectionTest {

    @Configuration
    @EnableConfigurationProperties
    @Import({StorageProperties.class, CloudinaryStorageService.class, CloudflareR2StorageService.class})
    static class StorageConfig {
    }

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(StorageConfig.class);

    @Test
    void cloudinarySelected() {
        runner.withPropertyValues("app.storage.provider=cloudinary").run(ctx -> {
            assertThat(ctx).hasSingleBean(StorageService.class);
            assertThat(ctx.getBean(StorageService.class)).isInstanceOf(CloudinaryStorageService.class);
        });
    }

    @Test
    void r2SelectedForOtherProviders() {
        for (String provider : new String[]{"r2", "minio", "s3"}) {
            runner.withPropertyValues("app.storage.provider=" + provider).run(ctx -> {
                assertThat(ctx).hasSingleBean(StorageService.class);
                assertThat(ctx.getBean(StorageService.class)).isInstanceOf(CloudflareR2StorageService.class);
            });
        }
    }
}
