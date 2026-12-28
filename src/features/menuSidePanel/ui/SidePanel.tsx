import Translate from "@mui/icons-material/Translate";
import {
  alpha,
  Box,
  Divider,
  FormControl,
  InputLabel,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  MenuItem,
  Select,
  SwipeableDrawer,
  Typography,
  useTheme,
} from "@mui/material";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import {
  useRouter as useAppRouter,
  usePathname,
  useSearchParams,
} from "next/navigation";
import React from "react";

import { useOptionalCookieConsentContext } from "#/features/cookieConsent/context/CookieConsentContext";
import { sidePanelProfileHref } from "#/features/menuSidePanel/lib/sidePanelProfileHref";
import type { Locales } from "#/i18n/i18n-types";
import { loadLocaleAsync } from "#/i18n/i18n-util.async";
import { localeLabels, localesForLanguagePicker } from "#/i18n/labels";
import { localeSwitchHref } from "#/i18n/localeSwitchHref";
import { parseSelectLocaleValue } from "#/i18n/parseSelectLocaleValue";
import { setStoredLocale } from "#/shared/browser-storage/localeStorage";
import { useI18nContext } from "#/shared/hooks";
import { parsePlaygroundPathname } from "#/shared/lib/playgroundRoute";

import { GITHUB_URL } from "#/constants";

type NavItemProps = {
  title: string;
  onClick?: () => void;
  href?: string;
};
const NavItem: React.FC<NavItemProps> = ({ title, onClick, href }) => {
  const component: React.ElementType = href ? "a" : "button";

  return (
    <ListItem disablePadding>
      <ListItemButton component={component} href={href} onClick={onClick}>
        <ListItemText primary={title} />
      </ListItemButton>
    </ListItem>
  );
};

type SidePanelProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
};

export const SidePanel: React.FC<SidePanelProps> = ({ isOpen, setIsOpen }) => {
  const appRouter = useAppRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { LL, locale: activeLocale } = useI18nContext();
  const theme = useTheme();
  const session = useSession();
  const cookieConsent = useOptionalCookieConsentContext();

  const profileHref =
    session.status === "authenticated"
      ? sidePanelProfileHref(session.data)
      : null;

  const handleOpenCookieSettings = () => {
    cookieConsent?.openCookieSettings();
    setIsOpen(false);
  };

  const handleChangeLocale = async (newLocale: Locales) => {
    if (newLocale === activeLocale) {
      return;
    }
    setStoredLocale(newLocale);
    await loadLocaleAsync(newLocale);
    const href = localeSwitchHref(
      pathname ?? "/",
      searchParams.toString(),
      newLocale,
    );
    appRouter.push(href);
    setIsOpen(false);
  };

  return (
    <>
      <SwipeableDrawer
        anchor="right"
        // The invisible edge target covers editor and output controls.
        disableSwipeToOpen={
          parsePlaygroundPathname(pathname ?? "") ? true : undefined
        }
        open={isOpen}
        onOpen={() => setIsOpen(true)}
        onClose={() => setIsOpen(false)}
        slotProps={{
          paper: {
            sx: {
              background: alpha(theme.appDesign.surfaceHigh, 0.88),
              backdropFilter: "blur(20px)",
              borderLeft: `1px solid ${alpha(theme.appDesign.outline, 0.16)}`,
            },
          },
        }}
      >
        <Box
          role="presentation"
          sx={{
            minWidth: "22vw",
          }}
        >
          <List
            subheader={
              <ListSubheader disableSticky>{LL.MAIN_MENU()}</ListSubheader>
            }
          >
            {profileHref ? (
              <Link href={profileHref}>
                <NavItem title={LL.PROFILE()} />
              </Link>
            ) : null}
            <NavItem title="GitHub" href={GITHUB_URL} />
            <NavItem title={LL.FEEDBACK()} href={`${GITHUB_URL}/issues`} />
            {session.status === "authenticated" && (
              <NavItem title={LL.LOGOUT()} onClick={() => signOut()} />
            )}
          </List>

          <Divider />

          <List
            subheader={
              <ListSubheader disableSticky>{LL.SETTINGS()}</ListSubheader>
            }
          >
            <ListItem>
              <ListItemIcon>
                <Translate />
              </ListItemIcon>
              <FormControl fullWidth>
                <InputLabel id="side-panel-language-label">
                  {LL.LANGUAGE()}
                </InputLabel>
                <Select
                  labelId="side-panel-language-label"
                  label={LL.LANGUAGE()}
                  value={activeLocale ?? "en"}
                  onChange={(event) => {
                    const newLocale = parseSelectLocaleValue(
                      String(event.target.value),
                    );
                    if (newLocale) {
                      void handleChangeLocale(newLocale);
                    }
                  }}
                >
                  {localesForLanguagePicker.map((localeOption) => (
                    <MenuItem key={localeOption} value={localeOption}>
                      <Typography>{localeLabels[localeOption]}</Typography>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </ListItem>
            <NavItem title={LL.PRIVACY_POLICY()} href="/privacy" />
            {cookieConsent ? (
              <NavItem
                title={LL.COOKIE_SETTINGS_LINK()}
                onClick={handleOpenCookieSettings}
              />
            ) : null}
          </List>
        </Box>
      </SwipeableDrawer>
    </>
  );
};
