import { SiteHeader } from "@/components/ui/SiteHeader";

/** Static shell shown while a driver page's params and data load. */
export function DriverPageFallback() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <div className="mx-auto w-full max-w-2xl space-y-3 px-5 pt-6" aria-busy="true">
        <div className="h-8 w-1/2 rounded-md bg-wash" />
        <div className="h-4 w-2/3 rounded-md bg-wash" />
        <div className="mt-6 h-48 rounded-2xl bg-wash" />
      </div>
    </div>
  );
}
