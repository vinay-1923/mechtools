export function BrandPanel({ tagline }: { tagline?: string }) {
  return (
    <div className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-primary to-accent lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="absolute inset-0 opacity-[0.07]" style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
        backgroundSize: '28px 28px',
      }} />
      <div className="relative flex items-center gap-2 text-primary-foreground">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 font-bold backdrop-blur-sm">
          M
        </div>
        <span className="text-lg font-semibold">MECHTOOLS</span>
      </div>
      <div className="relative max-w-md text-primary-foreground">
        <h2 className="text-3xl font-semibold leading-tight">
          {tagline ?? 'Order, customer & dispatch management for MECHFORCE.'}
        </h2>
        <p className="mt-4 text-sm text-primary-foreground/80">
          Track approvals, packing, dispatch and delivery in one place — from
          the moment an order lands to the moment it reaches the customer's
          dock.
        </p>
      </div>
      <p className="relative text-xs text-primary-foreground/60">
        &copy; {new Date().getFullYear()} MECHFORCE. All rights reserved.
      </p>
    </div>
  );
}
