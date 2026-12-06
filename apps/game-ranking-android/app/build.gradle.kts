plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Signatur nur aus der Umgebung (GitHub-Secrets im Workflow), nie im Repo.
val keystorePfad: String? = System.getenv("GR_KEYSTORE")?.takeIf { it.isNotBlank() }

android {
    namespace = "de.entenprinz.gameranking"
    compileSdk = 35

    defaultConfig {
        applicationId = "de.entenprinz.gameranking"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    signingConfigs {
        if (keystorePfad != null) {
            create("release") {
                storeFile = file(keystorePfad)
                storePassword = System.getenv("GR_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("GR_KEY_ALIAS") ?: "gameranking"
                keyPassword = System.getenv("GR_KEY_PASSWORD") ?: System.getenv("GR_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (keystorePfad != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all {
            // Vorschau-Bilder der Widgets (VorschauTest) landen in app/build/vorschau.
            it.workingDir = projectDir
            System.getenv("ROBOLECTRIC_DEPS")?.let { dir ->
                it.systemProperty("robolectric.offline", "true")
                it.systemProperty("robolectric.dependency.dir", dir)
            }
            System.getenv("GR_COVER_DIR")?.let { dir -> it.environment("GR_COVER_DIR", dir) }
        }
    }
}

dependencies {
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
    testImplementation("androidx.test:core:1.6.1")
}
