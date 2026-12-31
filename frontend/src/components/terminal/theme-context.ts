import { createContext, useContext } from "react";
import { Theme, THEMES } from "@/lib/theme";

export const ThemeContext = createContext<Theme>(THEMES.light);
export const useTheme = () => useContext(ThemeContext);
