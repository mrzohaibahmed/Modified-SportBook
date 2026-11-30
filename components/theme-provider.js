"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"

/** Light / dark / system theme, stored per browser by next-themes. */
export function ThemeProvider({ children }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  )
}
