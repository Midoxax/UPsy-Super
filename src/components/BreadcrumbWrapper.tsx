import { Fragment } from "react";
import { useRouter } from "@tanstack/react-router";
import { useLocation, Link } from "@/lib/router-compat";
import {
  Home,
  Info,
  Briefcase,
  Building,
  Users,
  User,
  Sparkles,
  Award,
  Mail,
  MessageCircle,
  Lightbulb,
  BookOpen,
  FileText,
  LogIn,
  LayoutDashboard,
  ChevronLeft,
} from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { useLocale } from "@/contexts/LocaleContext";
import { stripLocalePrefix, addLocalePrefix } from "@/lib/i18n/utils";
import { BRAND, seoForPath } from "@/lib/seo/meta";

const breadcrumbConfig: Record<
  string,
  { key: string; icon: any; color: string }
> = {
  "/": { key: "home", icon: Home, color: "text-u-gray-400" },
  "/about": { key: "about", icon: Info, color: "text-u-gold" },
  "/services": { key: "services", icon: Briefcase, color: "text-u-teal" },
  "/services/consulting-for-organizations": {
    key: "forOrganizations",
    icon: Building,
    color: "text-u-maroon",
  },
  "/psychologists": {
    key: "findPsychologist",
    icon: Users,
    color: "text-u-gold",
  },
  "/get-matched": { key: "getMatched", icon: Sparkles, color: "text-u-gold" },
  "/apply": { key: "accreditation", icon: Award, color: "text-u-teal" },
  "/contact": { key: "contact", icon: Mail, color: "text-u-gold" },
  "/skool": { key: "skool", icon: MessageCircle, color: "text-u-teal" },
  "/talent-innovation-hub": {
    key: "innovationHub",
    icon: Lightbulb,
    color: "text-u-maroon",
  },
  "/resources": { key: "resources", icon: BookOpen, color: "text-u-gold" },
  "/legal": { key: "legal", icon: FileText, color: "text-u-gray-400" },
  "/auth": { key: "login", icon: LogIn, color: "text-u-gray-400" },
  "/my-space": { key: "mySpace", icon: LayoutDashboard, color: "text-u-gold" },
  "/campaigns": { key: "campaigns", icon: Sparkles, color: "text-u-gray-400" },
  "/campaigns/join-specialist": {
    key: "joinSpecialist",
    icon: Award,
    color: "text-u-teal",
  },
  "/for-athletes": { key: "forAthletes", icon: Award, color: "text-u-gold" },
  "/for-organizations": {
    key: "forOrganizations",
    icon: Award,
    color: "text-u-teal",
  },
  "/learn": { key: "learn", icon: BookOpen, color: "text-u-gold" },
  "/learn/lsspm": { key: "leagueTraining", icon: Award, color: "text-u-teal" },
  "/newsletter": { key: "newsletter", icon: Mail, color: "text-u-gold" },
  "/athlete-hub": {
    key: "performanceCenter",
    icon: Award,
    color: "text-u-gold",
  },
  "/publish-profile": {
    key: "publishProfile",
    icon: FileText,
    color: "text-u-gray-400",
  },
  "/pricing-specialists": {
    key: "specialistPricing",
    icon: Award,
    color: "text-u-gold",
  },
};

export function BreadcrumbWrapper() {
  const location = useLocation();
  const isMobile = useIsMobile();
  const { locale, t } = useLocale();
  const router = useRouter();
  // A parent segment is only a crumb when it is a page of its own: "/booking"
  // or "/campaigns" exist only as prefixes, and linking them would 404.
  const routes = router.routesByPath as unknown as Record<string, unknown>;
  const isPage = (path: string) => !!(routes[path] || routes[path + "/"]);

  const cleanPath = stripLocalePrefix(location.pathname);

  // Not on the home page, the 404, the pitch deck (full-screen panels), or
  // a crew link, whose last segment is its secret token.
  if (
    cleanPath === "/" ||
    cleanPath === "/404" ||
    cleanPath === "/pitch" ||
    cleanPath.startsWith("/crew/") ||
    cleanPath.startsWith("/admin/exams/room/")
  ) {
    return null;
  }

  const getBreadcrumbs = () => {
    const segments = cleanPath.split("/").filter(Boolean);
    const crumbs = [
      {
        label: t("nav.home"),
        href: addLocalePrefix("/", locale),
        icon: Home,
        color: "text-u-gray-400",
      },
    ];

    segments.forEach((segment, index) => {
      const path = "/" + segments.slice(0, index + 1).join("/");
      if (index < segments.length - 1 && !isPage(path)) return;
      const config = breadcrumbConfig[path];

      if (config) {
        crumbs.push({
          label: t(`nav.${config.key}`),
          href: addLocalePrefix(path, locale),
          icon: config.icon,
          color: config.color,
        });
      } else {
        // The page's curated title in this language ("سياسة الخصوصية", not
        // "Privacy"), up to any subtitle; else the URL segment.
        const seo = seoForPath(addLocalePrefix(path, locale));
        crumbs.push({
          label: seo.curated
            ? seo.title.replace(BRAND, "").split(/\s*:\s/)[0]
            : segment.charAt(0).toUpperCase() +
              segment.slice(1).replace(/-/g, " "),
          href: addLocalePrefix(path, locale),
          icon: FileText,
          color: "text-u-gray-400",
        });
      }
    });

    return crumbs;
  };

  const crumbs = getBreadcrumbs();
  const visibleCrumbs =
    isMobile && crumbs.length > 2 ? crumbs.slice(-2) : crumbs;
  const showBackButton = isMobile && crumbs.length > 1;
  const backLink = crumbs.length > 1 ? crumbs[crumbs.length - 2].href : "/";

  return (
    <div className="bg-background/60 backdrop-blur-sm">
      <div className="container-custom py-2">
        <Breadcrumb>
          <BreadcrumbList>
            {showBackButton && (
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  {/* Icon-only, so it needs an explicit name — a screen reader
                      otherwise announces this link as nothing at all. */}
                  <Link
                    to={backLink}
                    aria-label={t("nav.back") || "Go back"}
                    className="flex items-center gap-1 p-1 -m-1 rounded-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
            )}

            {visibleCrumbs.map((crumb, index) => {
              const Icon = crumb.icon;
              const isLast = index === visibleCrumbs.length - 1;

              return (
                /*
                  Fragment, not a <div>: BreadcrumbList renders an <ol>, which
                  may only contain <li> children. Wrapping each crumb in a div
                  detached every <li> from its list, breaking the semantics
                  screen readers rely on to announce "item 2 of 3".
                  BreadcrumbItem and BreadcrumbSeparator are both <li>, so they
                  belong directly in the list.
                */
                <Fragment key={crumb.href}>
                  {index > 0 && !showBackButton && (
                    <BreadcrumbSeparator className="text-muted-foreground/40" />
                  )}

                  <BreadcrumbItem>
                    {isLast ? (
                      <BreadcrumbPage className="flex items-center gap-1.5 py-1 text-foreground font-semibold">
                        <Icon className="w-4 h-4" strokeWidth={2} />
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            crumb.color.replace("text-", "bg-"),
                          )}
                        />
                        {crumb.label}
                      </BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link
                          to={crumb.href}
                          className="flex items-center gap-1.5 py-1 text-muted-foreground hover:text-primary transition-colors"
                        >
                          <Icon className="w-4 h-4" strokeWidth={2} />
                          <span
                            className={cn(
                              "w-1.5 h-1.5 rounded-full",
                              crumb.color.replace("text-", "bg-"),
                            )}
                          />
                          {crumb.label}
                        </Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </div>
  );
}
