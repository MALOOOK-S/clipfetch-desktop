def patch_gradle(path='android/app/build.gradle'):
    with open(path, 'r', encoding='utf-8') as f:
        txt = f.read()

    if 'abiFilters' not in txt:
        txt = txt.replace(
            'defaultConfig {',
            "defaultConfig {\n        ndk {\n            abiFilters 'arm64-v8a', 'armeabi-v7a'\n        }",
            1
        )

    if 'useLegacyPackaging' not in txt:
        txt = txt.replace(
            'buildTypes {',
            "packaging {\n        jniLibs {\n            useLegacyPackaging = true\n        }\n    }\n    buildTypes {",
            1
        )

    deps = (
        '\n    implementation "io.github.junkfood02.youtubedl-android:library:0.18.1"\n'
        '    implementation "io.github.junkfood02.youtubedl-android:ffmpeg:0.18.1"\n'
    )
    if 'youtubedl-android' not in txt:
        txt = txt.replace('dependencies {', 'dependencies {' + deps, 1)

    with open(path, 'w', encoding='utf-8') as f:
        f.write(txt)
    print('Patched', path)


def patch_manifest(path='android/app/src/main/AndroidManifest.xml'):
    with open(path, 'r', encoding='utf-8') as f:
        txt = f.read()

    if 'extractNativeLibs' not in txt:
        txt = txt.replace(
            '<application',
            '<application\n        android:extractNativeLibs="true"\n        android:requestLegacyExternalStorage="true"\n        android:usesCleartextTraffic="true"',
            1
        )

    perms = (
        '    <uses-permission android:name="android.permission.INTERNET" />\n'
        '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n'
        '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n'
        '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />\n'
        '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n'
    )
    if 'WRITE_EXTERNAL_STORAGE' not in txt:
        txt = txt.replace('</manifest>', perms + '</manifest>')

    with open(path, 'w', encoding='utf-8') as f:
        f.write(txt)
    print('Patched', path)


if __name__ == '__main__':
    patch_gradle()
    patch_manifest()
