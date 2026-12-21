import { Switch, Text, TextInput } from "@/components";
import { At, Phone } from "@/components/svg";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useTheme } from "@/hooks/useThemeStore";
import { useUserStore } from "@/hooks/useUserStore";
import { withAlpha } from "@/themes/color";
import dynamicBorderRadius from "@/utils/borderRadius";
import { Check, Image as ImageIcon } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import SettingSectionLayout from "./components/SettingSectionLayout";

const RADIUS_INT = 5;
const RADIUS_EXT = 16;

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
    const { colors } = useTheme();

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
            <View style={{ gap: 24, paddingBottom: 32 }}>
                <View style={{ gap: 10 }}>
                    <Text
                        preset="label2"
                        color={withAlpha(colors.text.primary, 0.7)}
                    >
                        Identité locale
                    </Text>

                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {nameFields.map((field) => {
                            const isFocused = focusedField === field.key;

                            return (
                                <Pressable
                                    key={field.key}
                                    onPress={() => field.ref.current?.focus()}
                                    style={{
                                        flex: 1,
                                        backgroundColor: colors.surface.default,
                                        borderRadius: 16,
                                        paddingHorizontal: 14,
                                        paddingVertical: 10,
                                        gap: 4,
                                        borderWidth: 1.5,
                                        borderColor: isFocused
                                            ? colors.brand.primary
                                            : colors.border.subtle,
                                    }}
                                >
                                    <Text
                                        preset="meta.sm"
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
                                            paddingVertical: 2,
                                        }}
                                        onChangeText={field.onChangeText}
                                    />
                                </Pressable>
                            );
                        })}
                    </View>

                    <Text preset="body.sm" color={colors.text.secondary}>
                        La modification du prénom et du nom reste locale et
                        n'affecte pas votre compte École Directe.
                    </Text>

                    <Pressable
                        disabled={!ableToValidate}
                        onPress={handleSave}
                        style={({ pressed }) => ({
                            flexDirection: "row",
                            gap: 8,
                            paddingVertical: 14,
                            borderRadius: 16,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: ableToValidate
                                ? colors.brand.primary
                                : withAlpha(colors.text.primary, 0.08),
                            opacity: pressed && ableToValidate ? 0.85 : 1,
                        })}
                    >
                        <Check
                            size={17}
                            color={
                                ableToValidate
                                    ? colors.text.onBrand
                                    : withAlpha(colors.text.primary, 0.4)
                            }
                        />
                        <Text
                            preset="control.md"
                            color={
                                ableToValidate
                                    ? colors.text.onBrand
                                    : withAlpha(colors.text.primary, 0.4)
                            }
                        >
                            Enregistrer
                        </Text>
                    </Pressable>
                </View>

                    <Pressable
                        onPress={() =>
                            updateDisplay({
                                showProfilePhoto: !showProfilePhoto,
                            })
                        }
                        style={{
                            backgroundColor: colors.surface.default,
                            paddingHorizontal: 16,
                            minHeight: 62,
                            borderRadius: RADIUS_EXT,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 12,
                                flex: 1,
                            }}
                        >
                            <ImageIcon
                                size={18}
                                color={colors.text.primary}
                                opacity={0.7}
                            />
                            <View style={{ flex: 1 }}>
                                <Text preset="body.md" weight="medium">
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
                    </Pressable>

                    <View style={{ gap: 8 }}>
                    <Text
                        preset="label2"
                        color={withAlpha(colors.text.primary, 0.7)}
                    >
                        Coordonnées
                    </Text>
                    <View style={{ gap: 3 }}>
                        {contactItems.map((item, index) => (
                            <View
                                key={item.key}
                                style={{
                                    backgroundColor: colors.surface.default,
                                    paddingHorizontal: 16,
                                    minHeight: 54,
                                    ...dynamicBorderRadius(
                                        index,
                                        contactItems.length,
                                        RADIUS_INT,
                                        RADIUS_EXT
                                    ),
                                    flexDirection: "row",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 12,
                                }}
                            >
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            gap: 12,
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
                                        weight="medium"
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
