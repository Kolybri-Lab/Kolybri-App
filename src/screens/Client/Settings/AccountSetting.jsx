import { Switch, Text, TextInput } from "@/components";
import { At, Phone } from "@/components/svg";
import { ExpressivePressable } from "@/components/ui";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { withAlpha } from "@/themes/color";
import {
    getTintAlpha,
    iconSize,
    radius,
    spacing,
    touchTarget,
} from "@/themes/tokens";
import dynamicBorderRadius from "@/utils/borderRadius";
import { Check, Image as ImageIcon } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const formatPhoneNumber = (input) =>
    input.replace(/\D/g, "").replace(/(\d{2})(?=\d)/g, "$1 ");

export default function AccountScreen({ route }) {
    const label = route?.params?.label || "Compte";
    const profile = useUserStore((state) => state.profile);
    const setProfile = useUserStore((state) => state.setProfile);
    const showProfilePhoto = useSettingsStore(
        (state) => state.display.showProfilePhoto
    );
    const updateDisplay = useSettingsStore((state) => state.updateDisplay);
    const nameInputRef = useRef(null);
    const surnameInputRef = useRef(null);
    const { colors, isDark } = useTheme();
    const tint = getTintAlpha(isDark);

    const [profileDatas, setProfileDatas] = useState({
        name: profile?.name ?? "",
        surname: profile?.surname ?? "",
    });
    const [focusedField, setFocusedField] = useState(null);

    useEffect(() => {
        setProfileDatas({
            name: profile?.name ?? "",
            surname: profile?.surname ?? "",
        });
    }, [profile?.name, profile?.surname]);

    const trimmedName = profileDatas.name.trim();
    const trimmedSurname = profileDatas.surname.trim();
    const ableToValidate =
        Boolean(profile) &&
        trimmedName !== "" &&
        trimmedSurname !== "" &&
        (trimmedName !== (profile?.name ?? "") ||
            trimmedSurname !== (profile?.surname ?? ""));

    const formattedPhone = formatPhoneNumber(profile?.phone || "");

    const nameFields = [
        {
            key: "name",
            label: "Prénom",
            ref: nameInputRef,
            value: profileDatas.name,
            placeholder: "Prénom",
            onChangeText: (text) =>
                setProfileDatas((prev) => ({ ...prev, name: text })),
        },
        {
            key: "surname",
            label: "Nom",
            ref: surnameInputRef,
            value: profileDatas.surname,
            placeholder: "Nom",
            onChangeText: (text) =>
                setProfileDatas((prev) => ({ ...prev, surname: text })),
        },
    ];

    const contactItems = [
        {
            key: "email",
            label: "E-mail",
            value: profile?.email || "Non renseigné",
            icon: <At size={18} fill={colors.text.primary} opacity={0.7} />,
        },
        {
            key: "phone",
            label: "Téléphone",
            value: formattedPhone || "Non renseigné",
            icon: <Phone size={18} fill={colors.text.primary} opacity={0.7} />,
        },
    ];

    const handleSave = () => {
        if (!ableToValidate || !profile) return;
        setProfile({
            ...profile,
            name: trimmedName,
            surname: trimmedSurname,
        });
        setProfileDatas({
            name: trimmedName,
            surname: trimmedSurname,
        });
    };

    return (
        <SettingSectionLayout
            label={label}
            subtitle="Identité locale et coordonnées École Directe"
        >
            <View style={{ gap: spacing.sectionGap, paddingBottom: spacing.xl }}>
                <View style={{ gap: spacing.tileGap }}>
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        color={colors.text.primary}
                        style={{ paddingHorizontal: spacing.sm }}
                    >
                        Identité locale
                    </Text>

                    <View style={{ flexDirection: "row", gap: spacing.cardGap }}>
                        {nameFields.map((field) => {
                            const isFocused = focusedField === field.key;

                            return (
                                <ExpressivePressable
                                    key={field.key}
                                    variant="card"
                                    radiusMorph={false}
                                    disableRipple
                                    onPress={() => field.ref.current?.focus()}
                                    style={{
                                        flex: 1,
                                        backgroundColor: colors.surface.default,
                                        borderRadius: radius.input,
                                        paddingHorizontal: spacing.md,
                                        paddingVertical: spacing.sm,
                                        gap: spacing.xxs,
                                        borderWidth: 1.5,
                                        borderColor: isFocused
                                            ? colors.brand.primary
                                            : colors.border.subtle,
                                    }}
                                >
                                    <Text
                                        preset="label.sm"
                                        color={
                                            isFocused
                                                ? colors.brand.primary
                                                : colors.text.secondary
                                        }
                                    >
                                        {field.label}
                                    </Text>
                                    <TextInput
                                        ref={field.ref}
                                        value={field.value}
                                        placeholder={field.placeholder}
                                        placeholderTextColor={withAlpha(
                                            colors.text.primary,
                                            0.35
                                        )}
                                        onFocus={() =>
                                            setFocusedField(field.key)
                                        }
                                        onBlur={() =>
                                            setFocusedField((prev) =>
                                                prev === field.key ? null : prev
                                            )
                                        }
                                        style={{
                                            color: colors.text.primary,
                                            fontSize: 16,
                                            paddingVertical: spacing.xxs,
                                        }}
                                        onChangeText={field.onChangeText}
                                    />
                                </ExpressivePressable>
                            );
                        })}
                    </View>

                    <Text
                        preset="body.sm"
                        color={colors.text.secondary}
                        style={{
                            marginTop: spacing.xs,
                            paddingHorizontal: spacing.sm,
                        }}
                    >
                        La modification du prénom et du nom reste locale et
                        n'affecte pas votre compte École Directe.
                    </Text>

                    <ExpressivePressable
                        variant="button"
                        disabled={!ableToValidate}
                        onPress={handleSave}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: !ableToValidate }}
                        style={{
                            marginTop: spacing.sm,
                            flexDirection: "row",
                            gap: spacing.sm,
                            minHeight: touchTarget.comfortable,
                            borderRadius: radius.input,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: ableToValidate
                                ? colors.brand.primary
                                : withAlpha(colors.text.primary, tint.stateLayer),
                        }}
                    >
                        <Check
                            size={iconSize.sm}
                            color={
                                ableToValidate
                                    ? colors.text.onBrand
                                    : colors.text.secondary
                            }
                        />
                        <Text
                            preset="label.lg"
                            emphasized
                            color={
                                ableToValidate
                                    ? colors.text.onBrand
                                    : colors.text.secondary
                            }
                        >
                            Enregistrer
                        </Text>
                    </ExpressivePressable>
                </View>

                <ExpressivePressable
                    variant="card"
                    radiusMorph={false}
                    onPress={() =>
                        updateDisplay({
                            showProfilePhoto: !showProfilePhoto,
                        })
                    }
                    accessibilityRole="switch"
                    accessibilityState={{ checked: showProfilePhoto }}
                    style={{
                        backgroundColor: colors.surface.default,
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.smMd,
                        minHeight: 64,
                        borderRadius: radius.input,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: spacing.smMd,
                    }}
                >
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: spacing.smMd,
                            flex: 1,
                            minWidth: 0,
                        }}
                    >
                        <ImageIcon
                            size={18}
                            color={colors.text.primary}
                            opacity={0.7}
                        />
                        <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                            <Text preset="title.md">
                                Afficher la photo de profil
                            </Text>
                            <Text
                                preset="body.sm"
                                color={colors.text.secondary}
                            >
                                Affiche vos initiales si désactivé
                            </Text>
                        </View>
                    </View>
                    <Switch
                        value={showProfilePhoto}
                        onValueChange={(nextValue) =>
                            updateDisplay({ showProfilePhoto: nextValue })
                        }
                    />
                </ExpressivePressable>

                <View style={{ gap: spacing.tileGap }}>
                    <Text
                        preset="title.sm"
                        emphasized
                        uppercase
                        color={colors.text.primary}
                        style={{ paddingHorizontal: spacing.sm }}
                    >
                        Coordonnées
                    </Text>
                    <View style={{ gap: spacing.tileGap }}>
                        {contactItems.map((item, index) => (
                            <View
                                key={item.key}
                                style={{
                                    backgroundColor: colors.surface.default,
                                    paddingHorizontal: spacing.md,
                                    minHeight: 54,
                                    ...dynamicBorderRadius(
                                        index,
                                        contactItems.length,
                                        radius.tile,
                                        radius.input
                                    ),
                                    flexDirection: "row",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: spacing.smMd,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: spacing.smMd,
                                        flexShrink: 0,
                                    }}
                                >
                                    {item.icon}
                                    <Text
                                        preset="body.md"
                                        color={colors.text.secondary}
                                    >
                                        {item.label}
                                    </Text>
                                </View>
                                <Text
                                    preset="body.md"
                                    oneLine
                                    align="right"
                                    style={{ flex: 1 }}
                                >
                                    {item.value}
                                </Text>
                            </View>
                        ))}
                    </View>
                </View>
            </View>
        </SettingSectionLayout>
    );
}
