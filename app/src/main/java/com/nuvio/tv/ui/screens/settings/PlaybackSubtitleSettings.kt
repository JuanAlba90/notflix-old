package com.nuvio.tv.ui.screens.settings

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.nuvio.tv.R
import com.nuvio.tv.data.local.AVAILABLE_SUBTITLE_LANGUAGES
import com.nuvio.tv.data.local.LibassRenderScale
import com.nuvio.tv.data.local.PlayerPreference
import com.nuvio.tv.data.local.PlayerSettings
import com.nuvio.tv.data.local.SubtitleLanguageOption
import com.nuvio.tv.data.local.SubtitleStyleSettings
import com.nuvio.tv.data.local.displayName
import com.nuvio.tv.ui.theme.NuvioPrimitives

private val subtitleColors = listOf(
    Color.White,
    Color(0xFFD9D9D9),
    Color.Yellow,
    Color.Cyan,
    Color.Green,
    Color.Magenta,
    Color(0xFFFF6B6B),
    Color(0xFFFFA500),
    Color(0xFF90EE90)
)

private val subtitleBackgroundColors = listOf(
    Color.Transparent,
    Color.Black,
    Color(0x80000000),
    NuvioPrimitives.neutral900,
    NuvioPrimitives.neutral800
)

private val subtitleOutlineColors = listOf(
    Color.Black,
    NuvioPrimitives.neutral900,
    NuvioPrimitives.neutral750,
    Color.White
)

@Composable
internal fun PlaybackSubtitlesSection(
    settings: PlayerSettings,
    onUpdate: PlaybackSettingsUpdate,
    onOpenDialog: (PlaybackDialog) -> Unit
) {
    val style = settings.subtitleStyle
    val enabled = settings.playerPreference != PlayerPreference.EXTERNAL
    val languageSelectionEnabled = enabled || settings.externalPlayerForwardSubtitles

    SettingsSectionLabel(text = stringResource(R.string.sub_languages_label))
    SettingsActionRow(
        settingId = "PlaybackSubtitleSettings.sub_preferred_lang",
        title = stringResource(R.string.sub_preferred_lang),
        subtitle = null,
        value = subtitleLanguageLabel(style),
        enabled = languageSelectionEnabled,
        onClick = { onOpenDialog(PlaybackDialog.SUBTITLE_LANGUAGE) }
    )
    SettingsActionRow(
        settingId = "PlaybackSubtitleSettings.sub_secondary_lang",
        title = stringResource(R.string.sub_secondary_lang),
        subtitle = null,
        value = style.secondaryPreferredLanguage
            ?.let { code -> AVAILABLE_SUBTITLE_LANGUAGES.find { it.code == code }?.displayName }
            ?: stringResource(R.string.sub_not_set),
        enabled = languageSelectionEnabled,
        onClick = { onOpenDialog(PlaybackDialog.SECONDARY_SUBTITLE_LANGUAGE) }
    )
    if (notflixSettingsGroupVisible("AutoSyncSettingsItems.")) {
        autoSyncSettingsItems(enabled = enabled)
        audioSyncSettingsItems(enabled = enabled)
    }

    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_use_forced_subtitles",
        title = stringResource(R.string.sub_use_forced_subtitles),
        subtitle = stringResource(R.string.sub_use_forced_subtitles_desc),
        checked = style.useForcedSubtitles,
        onToggle = { onUpdate { setUseForcedSubtitles(!style.useForcedSubtitles) } },
        enabled = enabled
    )
    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_show_only_preferred_languages",
        title = stringResource(R.string.sub_show_only_preferred_languages),
        subtitle = stringResource(R.string.sub_show_only_preferred_languages_desc),
        checked = style.showOnlyPreferredLanguages,
        onToggle = { onUpdate { setSubtitleShowOnlyPreferredLanguages(!style.showOnlyPreferredLanguages) } },
        enabled = enabled
    )
    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_strip_sdh",
        title = stringResource(R.string.sub_strip_sdh),
        subtitle = stringResource(R.string.sub_strip_sdh_desc),
        checked = style.stripSdh,
        onToggle = { onUpdate { setSubtitleStripSdh(!style.stripSdh) } },
        enabled = enabled
    )
    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_on_rewind",
        title = stringResource(R.string.sub_on_rewind),
        subtitle = stringResource(R.string.sub_on_rewind_desc),
        checked = style.subtitlesOnRewind,
        onToggle = { onUpdate { setSubtitlesOnRewind(!style.subtitlesOnRewind) } },
        enabled = enabled
    )

    SettingsSectionLabel(text = stringResource(R.string.sub_style_label))
    SliderSettingsItem(
        settingId = "PlaybackSubtitleSettings.sub_size",
        title = stringResource(R.string.sub_size),
        value = style.size,
        valueText = "${style.size}%",
        minValue = 50,
        maxValue = 200,
        step = 10,
        onValueChange = { size -> onUpdate { setSubtitleSize(size) } },
        enabled = enabled
    )
    SliderSettingsItem(
        settingId = "PlaybackSubtitleSettings.sub_vertical_offset",
        title = stringResource(R.string.sub_vertical_offset),
        value = style.verticalOffset,
        valueText = "${style.verticalOffset}%",
        minValue = -20,
        maxValue = 50,
        step = 1,
        onValueChange = { offset -> onUpdate { setSubtitleVerticalOffset(offset) } },
        enabled = enabled
    )
    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_bold",
        title = stringResource(R.string.sub_bold),
        subtitle = stringResource(R.string.sub_bold_sub),
        checked = style.bold,
        onToggle = { onUpdate { setSubtitleBold(!style.bold) } },
        enabled = enabled
    )
    ColorSettingsItem(
        settingId = "PlaybackSubtitleSettings.sub_text_color",
        title = stringResource(R.string.sub_text_color),
        currentColor = Color(style.textColor),
        onClick = { onOpenDialog(PlaybackDialog.SUBTITLE_TEXT_COLOR) },
        enabled = enabled
    )
    ColorSettingsItem(
        settingId = "PlaybackSubtitleSettings.sub_bg_color",
        title = stringResource(R.string.sub_bg_color),
        currentColor = Color(style.backgroundColor),
        showTransparent = style.backgroundColor == Color.Transparent.toArgb(),
        onClick = { onOpenDialog(PlaybackDialog.SUBTITLE_BACKGROUND_COLOR) },
        enabled = enabled
    )
    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_outline",
        title = stringResource(R.string.sub_outline),
        subtitle = stringResource(R.string.sub_outline_sub),
        checked = style.outlineEnabled,
        onToggle = { onUpdate { setSubtitleOutlineEnabled(!style.outlineEnabled) } },
        enabled = enabled
    )
    if (style.outlineEnabled) {
        ColorSettingsItem(
            settingId = "PlaybackSubtitleSettings.sub_outline_color",
            title = stringResource(R.string.sub_outline_color),
            currentColor = Color(style.outlineColor),
            onClick = { onOpenDialog(PlaybackDialog.SUBTITLE_OUTLINE_COLOR) },
            enabled = enabled
        )
    }
    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_hdr_style",
        title = stringResource(R.string.sub_hdr_style),
        subtitle = stringResource(R.string.sub_hdr_style_sub),
        checked = style.hdrStyleEnabled,
        onToggle = { onUpdate { setSubtitleHdrStyleEnabled(!style.hdrStyleEnabled) } },
        enabled = enabled
    )
    TvCustomSubtitleFontRow(
        selectedFontId = style.customFontId,
        enabled = enabled,
        onSelectFont = { fontId -> onUpdate { setSubtitleCustomFontId(fontId) } }
    )
    if (style.hdrStyleEnabled) {
        ColorSettingsItem(
            settingId = "PlaybackSubtitleSettings.sub_hdr_text_color",
            title = stringResource(R.string.sub_hdr_text_color),
            currentColor = Color(style.hdrTextColor),
            onClick = { onOpenDialog(PlaybackDialog.SUBTITLE_HDR_TEXT_COLOR) },
            enabled = enabled
        )
        SliderSettingsItem(
            settingId = "PlaybackSubtitleSettings.sub_hdr_brightness",
            title = stringResource(R.string.sub_hdr_brightness),
            value = style.hdrBrightness,
            valueText = "${style.hdrBrightness}%",
            minValue = SubtitleStyleSettings.HDR_BRIGHTNESS_MIN,
            maxValue = SubtitleStyleSettings.HDR_BRIGHTNESS_MAX,
            step = 5,
            onValueChange = { brightness -> onUpdate { setSubtitleHdrBrightness(brightness) } },
            enabled = enabled
        )
    }

    SettingsSectionLabel(text = stringResource(R.string.sub_advanced_section))
    SettingsToggleRow(
        settingId = "PlaybackSubtitleSettings.sub_libass",
        title = stringResource(R.string.sub_libass),
        subtitle = stringResource(R.string.sub_libass_sub),
        checked = settings.useLibass,
        onToggle = { onUpdate { setUseLibass(!settings.useLibass) } },
        enabled = enabled
    )
    if (settings.useLibass) {
        SettingsActionRow(
            settingId = "PlaybackSubtitleSettings.sub_libass_render_scale",
            title = stringResource(R.string.sub_libass_render_scale),
            subtitle = stringResource(R.string.sub_libass_render_scale_sub),
            value = settings.libassRenderScale.label,
            onClick = { onOpenDialog(PlaybackDialog.LIBASS_RENDER_SCALE) }
        )
    }
}

@Composable
private fun TvCustomSubtitleFontRow(
    selectedFontId: String?,
    enabled: Boolean,
    onSelectFont: (String?) -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    var showDialog by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
    var installed by androidx.compose.runtime.remember {
        androidx.compose.runtime.mutableStateOf(com.nuvio.tv.ui.screens.player.SubtitleFonts.installed(context))
    }
    var statusMessage by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf<String?>(null) }
    val selectedName = installed.firstOrNull { it.id == selectedFontId }?.name
        ?: stringResource(R.string.notflix_sub_custom_font_default)

    val importFont = com.nuvio.tv.ui.screens.player.rememberTvSubtitleFontImporter(
        onResult = { res ->
            res.onSuccess { font ->
                installed = com.nuvio.tv.ui.screens.player.SubtitleFonts.installed(context)
                onSelectFont(font.id)
                statusMessage = font.name
            }.onFailure { err ->
                statusMessage = err.message
            }
        },
        onPickerUnavailable = {
            val scanned = com.nuvio.tv.ui.screens.player.SubtitleFonts.importFromExternalFolder(context)
            installed = com.nuvio.tv.ui.screens.player.SubtitleFonts.installed(context)
            if (scanned.isNotEmpty()) {
                onSelectFont(scanned.first().id)
                statusMessage = scanned.first().name
            } else {
                statusMessage = context.getString(R.string.notflix_sub_custom_font_folder_hint)
            }
        }
    )

    SettingsActionRow(
        settingId = "PlaybackSubtitleSettings.sub_custom_font",
        title = stringResource(R.string.notflix_sub_custom_font_title),
        subtitle = stringResource(R.string.notflix_sub_custom_font_sub),
        value = selectedName,
        onClick = {
            installed = com.nuvio.tv.ui.screens.player.SubtitleFonts.installed(context)
            statusMessage = null
            showDialog = true
        },
        enabled = enabled
    )

    if (showDialog) {
        com.nuvio.tv.ui.components.NuvioDialog(
            onDismiss = { showDialog = false },
            title = stringResource(R.string.notflix_sub_custom_font_title),
            subtitle = statusMessage ?: stringResource(R.string.notflix_sub_custom_font_folder_hint),
            width = 460.dp
        ) {
            androidx.compose.foundation.layout.Column(
                verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)
            ) {
                SettingsActionRow(
                    title = stringResource(R.string.notflix_sub_custom_font_default),
                    subtitle = null,
                    value = if (selectedFontId == null) "✓" else null,
                    onClick = { onSelectFont(null); showDialog = false }
                )
                installed.forEach { font ->
                    SettingsActionRow(
                        title = font.name,
                        subtitle = font.familyName.takeIf { it != font.name },
                        value = if (selectedFontId == font.id) "✓" else null,
                        onClick = { onSelectFont(font.id); showDialog = false }
                    )
                }
                SettingsActionRow(
                    title = stringResource(R.string.notflix_sub_custom_font_import),
                    subtitle = null,
                    onClick = { importFont() }
                )
                SettingsActionRow(
                    title = stringResource(R.string.notflix_sub_custom_font_scan_folder),
                    subtitle = null,
                    onClick = {
                        val scanned = com.nuvio.tv.ui.screens.player.SubtitleFonts.importFromExternalFolder(context)
                        installed = com.nuvio.tv.ui.screens.player.SubtitleFonts.installed(context)
                        if (scanned.isNotEmpty()) {
                            onSelectFont(scanned.first().id)
                            statusMessage = scanned.first().name
                        } else {
                            statusMessage = context.getString(R.string.notflix_sub_custom_font_folder_hint)
                        }
                    }
                )
            }
        }
    }
}

@Composable
internal fun subtitleLanguageLabel(style: SubtitleStyleSettings): String = when {
    style.preferredLanguage == "none" -> stringResource(R.string.action_none)
    style.isPreferredLanguageSystemDefault -> stringResource(R.string.appearance_language_system)
    else -> AVAILABLE_SUBTITLE_LANGUAGES.find { it.code == style.preferredLanguage }?.displayName
        ?: stringResource(R.string.appearance_language_system)
}

@Composable
internal fun SubtitleSettingsDialogs(
    dialog: PlaybackDialog?,
    settings: PlayerSettings,
    onUpdate: PlaybackSettingsUpdate,
    onDismiss: () -> Unit
) {
    val style = settings.subtitleStyle
    when (dialog) {
        PlaybackDialog.SUBTITLE_LANGUAGE -> LanguageSelectionDialog(
            title = stringResource(R.string.sub_preferred_lang),
            selectedLanguage = when {
                style.preferredLanguage == "none" -> null
                style.isPreferredLanguageSystemDefault -> SubtitleLanguageOption.DEVICE
                else -> style.preferredLanguage
            },
            showNoneOption = true,
            extraOptions = listOf(SubtitleLanguageOption.DEVICE to stringResource(R.string.appearance_language_system)),
            onLanguageSelected = { language ->
                onUpdate { setSubtitlePreferredLanguage(language ?: "none") }
                onDismiss()
            },
            onDismiss = onDismiss
        )
        PlaybackDialog.SECONDARY_SUBTITLE_LANGUAGE -> LanguageSelectionDialog(
            title = stringResource(R.string.sub_secondary_lang),
            selectedLanguage = style.secondaryPreferredLanguage,
            showNoneOption = true,
            onLanguageSelected = { language ->
                onUpdate { setSubtitleSecondaryLanguage(language) }
                onDismiss()
            },
            onDismiss = onDismiss
        )
        PlaybackDialog.SUBTITLE_TEXT_COLOR -> ColorSelectionDialog(
            title = stringResource(R.string.sub_text_color),
            colors = subtitleColors,
            selectedColor = Color(style.textColor),
            onColorSelected = { color ->
                onUpdate { setSubtitleTextColor(color.toArgb()) }
                onDismiss()
            },
            onDismiss = onDismiss
        )
        PlaybackDialog.SUBTITLE_BACKGROUND_COLOR -> ColorSelectionDialog(
            title = stringResource(R.string.sub_bg_color),
            colors = subtitleBackgroundColors,
            selectedColor = Color(style.backgroundColor),
            showTransparentOption = true,
            onColorSelected = { color ->
                onUpdate { setSubtitleBackgroundColor(color.toArgb()) }
                onDismiss()
            },
            onDismiss = onDismiss
        )
        PlaybackDialog.SUBTITLE_OUTLINE_COLOR -> ColorSelectionDialog(
            title = stringResource(R.string.sub_outline_color),
            colors = subtitleOutlineColors,
            selectedColor = Color(style.outlineColor),
            onColorSelected = { color ->
                onUpdate { setSubtitleOutlineColor(color.toArgb()) }
                onDismiss()
            },
            onDismiss = onDismiss
        )
        PlaybackDialog.SUBTITLE_HDR_TEXT_COLOR -> ColorSelectionDialog(
            title = stringResource(R.string.sub_hdr_text_color),
            colors = subtitleColors,
            selectedColor = Color(style.hdrTextColor),
            onColorSelected = { color ->
                onUpdate { setSubtitleHdrTextColor(color.toArgb()) }
                onDismiss()
            },
            onDismiss = onDismiss
        )
        PlaybackDialog.LIBASS_RENDER_SCALE -> SettingsSingleChoiceDialog(
            title = stringResource(R.string.sub_libass_render_scale),
            options = LibassRenderScale.entries.map { scale ->
                SettingsPickerOption(
                    scale,
                    scale.label,
                    null
                )
            },
            selectedValue = settings.libassRenderScale,
            onOptionSelected = { scale ->
                onUpdate { setLibassRenderScale(scale) }
                onDismiss()
            },
            onDismiss = onDismiss
        )
        else -> Unit
    }
}
