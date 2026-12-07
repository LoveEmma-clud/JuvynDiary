plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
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

    buildFeatures { compose = false }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core-ktx:1.15.0")
}