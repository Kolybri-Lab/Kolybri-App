import { useTheme } from "@/hooks/useThemeStore";
import { withAlpha } from "@/themes/color";
import Svg, { ClipPath, Defs, G, Mask, Path, Rect } from "react-native-svg";
import { SimpleFlammeProps } from "../types";

export default function SimpleFlamme({
    size,
    width,
    height,
    color,
    fill,
    ...props
}: SimpleFlammeProps = {}) {
    const { colors, isDark } = useTheme();
    const computedWidth = width || (size ? size : 51);
    const computedHeight = height || (size ? (size * 68) / 51 : 68);

    const lightColor =
        color === "orange"
            ? isDark
                ? colors.state.streakText
                : withAlpha(colors.state.streak, 0.55)
            : colors.text.raised;
    const darkColor =
        color === "orange" ? colors.state.streak : colors.text.secondary;

    return (
        <Svg
            width={computedWidth}
            height={computedHeight}
            viewBox="0 0 51 68"
            fill="none"
            {...props}
        >
            <G clipPath="url(#clip0_1377_965)">
                <Mask
                    id="mask0_1377_965"
                    maskUnits="userSpaceOnUse"
                    x="0"
                    y="0"
                    width="51"
                    height="68"
                >
                    <Path d="M51 0H0V68H51V0Z" fill="white" />
                </Mask>
                <G mask="url(#mask0_1377_965)">
                    <Path
                        d="M42.0788 36.2136C42.0833 47.2803 34.655 55.9203 24.4693 55.8708C24.3892 55.8749 24.3135 55.8775 24.2375 55.8734C24.1447 55.8775 24.0493 55.8785 23.9565 55.8785C23.8764 55.8785 23.7919 55.8775 23.7118 55.8734C13.6928 56.2485 5.36719 47.1766 5.36719 35.993C5.36719 35.2251 5.44999 34.4559 5.60176 33.6836C6.04368 28.1419 9.76525 21.6474 9.25573 16.171C9.15854 15.1517 10.3092 14.4772 11.1866 15.0272C12.4071 15.7872 13.9657 16.8157 15.6542 17.97C19.0852 13.4168 22.4346 8.72524 23.6124 3.96453C23.8703 2.91749 25.2611 2.64518 25.8786 3.53557C30.4174 10.1195 42.0748 27.2876 42.0788 36.2136Z"
                        fill={lightColor}
                    />
                    <Mask
                        id="mask1_1377_965"
                        maskUnits="userSpaceOnUse"
                        x="4"
                        y="13"
                        width="23"
                        height="48"
                    >
                        <Path
                            d="M4.12109 13.0859H26.5302V60.0444H4.12109V13.0859Z"
                            fill="white"
                        />
                    </Mask>
                    <G mask="url(#mask1_1377_965)">
                        <G opacity={0.5}>
                            <Path
                                d="M26.0721 55.7404C25.5449 55.8101 25.0094 55.8496 24.4693 55.866C24.3892 55.8701 24.3135 55.8752 24.2375 55.8711C24.1447 55.8752 24.0493 55.8737 23.9565 55.8737C23.8764 55.8737 23.7919 55.8752 23.7118 55.8711C13.6412 56.146 5.36719 47.1719 5.36719 35.9882C5.36719 35.2201 5.44973 34.4536 5.60176 33.6814C6.04342 28.1397 9.76489 21.6433 9.25573 16.1687C9.1587 15.1495 10.3085 14.4746 11.1866 15.025C12.4085 15.7856 13.9621 16.8123 15.6542 17.9652C15.6712 17.9406 15.6872 17.9206 15.7083 17.896C15.7295 23.1119 13.7286 29.0073 13.3238 34.1043C13.1718 34.8765 13.0868 35.643 13.0868 36.4111C13.0868 45.989 18.29 53.695 26.0721 55.7404Z"
                                fill={lightColor}
                            />
                        </G>
                    </G>
                    <Path
                        d="M37.792 42.3986C38.2518 49.9144 30.9923 55.4418 24.4793 55.7701C24.383 55.7757 24.2877 55.7826 24.1912 55.7775C24.0735 55.7831 23.9498 55.7815 23.8266 55.7818L23.6862 55.7821C23.6327 55.7822 23.579 55.7843 23.5254 55.7791C16.4402 55.9015 10.0515 51.1365 9.66099 42.7545C9.38733 36.8137 21.0384 28.8315 24.1395 18.3203C24.1395 18.3203 38.4642 34.0695 37.792 42.3986Z"
                        fill={darkColor}
                    />
                    <Path
                        d="M24.1901 55.9453C24.0777 55.956 23.9665 55.9557 23.8487 55.956C23.7416 55.9562 23.6345 55.957 23.5273 55.9469C23.6238 55.952 23.7234 55.9499 23.8252 55.9496C23.9484 55.9493 24.0724 55.951 24.1901 55.9453Z"
                        fill={darkColor}
                    />
                </G>
            </G>
            <Defs>
                <ClipPath id="clip0_1377_965">
                    <Rect width="51" height="68" fill="white" />
                </ClipPath>
            </Defs>
        </Svg>
    );
}
