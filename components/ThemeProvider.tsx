"use client"

import * as React from "react"

type ThemeName = "light" | "dark" | "system"
type ThemeAttribute = "class" | `data-${string}`

type ThemeContextValue = {
    theme: ThemeName
    resolvedTheme: Exclude<ThemeName, "system">
    systemTheme: Exclude<ThemeName, "system">
    setTheme: React.Dispatch<React.SetStateAction<ThemeName>>
    themes: ThemeName[]
    forcedTheme?: ThemeName
}

type ThemeProviderProps = React.PropsWithChildren<{
    attribute?: ThemeAttribute | ThemeAttribute[]
    defaultTheme?: ThemeName
    enableSystem?: boolean
    enableColorScheme?: boolean
    disableTransitionOnChange?: boolean
    forcedTheme?: ThemeName
    storageKey?: string
}>

const THEME_STORAGE_KEY = "theme"
const THEME_VALUES: Array<Exclude<ThemeName, "system">> = ["light", "dark"]
const MEDIA_QUERY = "(prefers-color-scheme: dark)"

const ThemeContext = React.createContext<ThemeContextValue | undefined>(undefined)

function getSystemTheme(): Exclude<ThemeName, "system"> {
    if (typeof window === "undefined") {
        return "light"
    }

    return window.matchMedia(MEDIA_QUERY).matches ? "dark" : "light"
}

function getStoredTheme(storageKey: string, defaultTheme: ThemeName): ThemeName {
    if (typeof window === "undefined") {
        return defaultTheme
    }

    try {
        const storedTheme = window.localStorage.getItem(storageKey)
        if (storedTheme === "light" || storedTheme === "dark" || storedTheme === "system") {
            return storedTheme
        }
    } catch {
        return defaultTheme
    }

    return defaultTheme
}

function withTransitionsDisabled(nonce?: string): (() => void) | null {
    if (typeof document === "undefined") {
        return null
    }

    const style = document.createElement("style")
    if (nonce) {
        style.setAttribute("nonce", nonce)
    }

    style.appendChild(
        document.createTextNode(
            "*,*::before,*::after{-webkit-transition:none!important;-moz-transition:none!important;-o-transition:none!important;-ms-transition:none!important;transition:none!important}",
        ),
    )

    document.head.appendChild(style)

    return () => {
        window.getComputedStyle(document.body)
        window.setTimeout(() => {
            document.head.removeChild(style)
        }, 1)
    }
}

function applyThemeToDocument({
    attribute,
    enableColorScheme,
    resolvedTheme,
}: {
    attribute: ThemeAttribute | ThemeAttribute[]
    enableColorScheme: boolean
    resolvedTheme: Exclude<ThemeName, "system">
}) {
    const root = document.documentElement
    const attributes = Array.isArray(attribute) ? attribute : [attribute]

    for (const currentAttribute of attributes) {
        if (currentAttribute === "class") {
            root.classList.remove(...THEME_VALUES)
            root.classList.add(resolvedTheme)
            continue
        }

        root.setAttribute(currentAttribute, resolvedTheme)
    }

    if (enableColorScheme) {
        root.style.colorScheme = resolvedTheme
    }
}

export function ThemeProvider({
    children,
    attribute = "class",
    defaultTheme = "light",
    enableSystem = true,
    enableColorScheme = true,
    disableTransitionOnChange = false,
    forcedTheme,
    storageKey = THEME_STORAGE_KEY,
}: ThemeProviderProps) {
    const [theme, setThemeState] = React.useState<ThemeName>(() => getStoredTheme(storageKey, defaultTheme))
    const [systemTheme, setSystemTheme] = React.useState<Exclude<ThemeName, "system">>(() => getSystemTheme())

    const resolvedTheme = React.useMemo<Exclude<ThemeName, "system">>(() => {
        if (forcedTheme && forcedTheme !== "system") {
            return forcedTheme
        }

        if (theme === "system") {
            return enableSystem ? systemTheme : "light"
        }

        return theme
    }, [enableSystem, forcedTheme, systemTheme, theme])

    const setTheme = React.useCallback<React.Dispatch<React.SetStateAction<ThemeName>>>((value) => {
        setThemeState((currentTheme) => {
            const nextTheme = typeof value === "function" ? value(currentTheme) : value

            try {
                window.localStorage.setItem(storageKey, nextTheme)
            } catch {
                return nextTheme
            }

            return nextTheme
        })
    }, [storageKey])

    React.useEffect(() => {
        if (typeof window === "undefined") {
            return
        }

        const mediaQuery = window.matchMedia(MEDIA_QUERY)
        const handleChange = (event: MediaQueryListEvent) => {
            setSystemTheme(event.matches ? "dark" : "light")
        }

        mediaQuery.addEventListener("change", handleChange)

        return () => {
            mediaQuery.removeEventListener("change", handleChange)
        }
    }, [])

    React.useEffect(() => {
        if (typeof window === "undefined") {
            return
        }

        const handleStorage = (event: StorageEvent) => {
            if (event.key !== storageKey) {
                return
            }

            if (event.newValue === "light" || event.newValue === "dark" || event.newValue === "system") {
                setThemeState(event.newValue)
                return
            }

            setThemeState(defaultTheme)
        }

        window.addEventListener("storage", handleStorage)

        return () => {
            window.removeEventListener("storage", handleStorage)
        }
    }, [defaultTheme, storageKey])

    React.useEffect(() => {
        const restoreTransitions = disableTransitionOnChange ? withTransitionsDisabled() : null
        applyThemeToDocument({
            attribute,
            enableColorScheme,
            resolvedTheme,
        })
        restoreTransitions?.()
    }, [attribute, disableTransitionOnChange, enableColorScheme, resolvedTheme])

    const contextValue = React.useMemo<ThemeContextValue>(() => ({
        theme: forcedTheme ?? theme,
        resolvedTheme,
        systemTheme,
        setTheme,
        themes: enableSystem ? [...THEME_VALUES, "system"] : [...THEME_VALUES],
        forcedTheme,
    }), [enableSystem, forcedTheme, resolvedTheme, setTheme, systemTheme, theme])

    return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
    const context = React.useContext(ThemeContext)

    if (!context) {
        return {
            theme: "light",
            resolvedTheme: "light",
            systemTheme: "light",
            setTheme: () => undefined,
            themes: [...THEME_VALUES, "system"],
            forcedTheme: undefined,
        }
    }

    return context
}