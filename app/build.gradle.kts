plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.juvyn.diary"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.juvyn.diary"
        minSdk = 24
        targetSdk = 35
        versionCode = 2
        versionName = "0.2.0-test"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}