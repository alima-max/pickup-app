import { forwardRef } from "react";
import {
  Link as RouterLink,
  useLocation,
  useNavigate,
  useParams as useRouteParams,
} from "react-router-dom";
import type { ComponentProps } from "react";

type LinkProps = Omit<ComponentProps<typeof RouterLink>, "to"> & {
  href: string;
};

const SHEET_PATH = /^\/(search|categories|you|item(?:\/|$))/;

/** Internal links keep the current page behind the routes shown as sheets. */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, state, ...props },
  ref,
) {
  const location = useLocation();
  const backgroundLocation = SHEET_PATH.test(href)
    ? location.state?.backgroundLocation ?? location
    : undefined;

  return (
    <RouterLink
      {...props}
      ref={ref}
      to={href}
      state={state ?? (backgroundLocation ? { backgroundLocation } : undefined)}
    />
  );
});

export default Link;

export function usePathname() {
  return useLocation().pathname;
}

export function useSearchParams() {
  return new URLSearchParams(useLocation().search);
}

export function useParams<T extends Record<string, string>>() {
  return useRouteParams<keyof T & string>() as T;
}

export function useRouter() {
  const navigate = useNavigate();
  return {
    push: (href: string) => navigate(href),
    replace: (href: string) => navigate(href, { replace: true }),
    back: () => navigate(-1),
  };
}
