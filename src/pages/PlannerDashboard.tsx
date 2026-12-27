import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  CircleDollarSign,
  LayoutDashboard,
  MessageSquareText,
  Plus,
  Settings,
  Star,
  Users,
} from "lucide-react";
import PersistenceNotice from "@/components/onboarding/PersistenceNotice";

const sections = [
  { id: "overview", label: "Overview", Icon: LayoutDashboard },
  { id: "trips", label: "My Trips", Icon: BriefcaseBusiness },
  { id: "create", label: "Create New Trip", Icon: Plus },
  { id: "bookings", label: "Bookings and Reservations", Icon: CalendarDays },
  { id: "customers", label: "Customers", Icon: Users },
  { id: "earnings", label: "Earnings", Icon: CircleDollarSign },
  { id: "reviews", label: "Reviews", Icon: Star },
  { id: "business", label: "Business Profile", Icon: BriefcaseBusiness },
  { id: "settings", label: "Settings", Icon: Settings },
  { id: "messages", label: "Messages", Icon: MessageSquareText },
] as const;

type SectionId = (typeof sections)[number]["id"];

const EmptyState = ({ title, message }: { title: string; message: string }) => (
  <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
    <h2 className="font-display text-lg font-bold">{title}</h2>
    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{message}</p>
  </div>
);

const PlannerDashboard = () => {
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const section = sections.find((item) => item.id === activeSection) ?? sections[0];

  const renderSection = () => {
    switch (activeSection) {
      case "overview":
        return (
          <div className="space-y-5">
            <EmptyState
              title="Welcome to your planner workspace"
              message="Trips, bookings, earnings and reviews will appear here when their database integrations are available."
            />
            <Link to="/explore" className="inline-flex h-11 items-center rounded-xl border px-4 text-sm font-semibold hover:bg-muted">
              Preview public trips
            </Link>
          </div>
        );
      case "trips":
        return <EmptyState title="My Trips" message="No planner trip data is connected. Existing sample trips are not shown as your listings." />;
      case "create":
        return (
          <div className="space-y-4">
            <EmptyState
              title="Trip publishing is unavailable"
              message="Planner verification cannot currently be checked. Creating or publishing trips will remain disabled until verification and server-side authorization are implemented."
            />
            <button type="button" disabled className="inline-flex h-11 cursor-not-allowed items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground opacity-50">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create a trip
            </button>
          </div>
        );
      case "bookings":
        return <EmptyState title="Bookings and Reservations" message="Booking data is not connected yet." />;
      case "customers":
        return <EmptyState title="Customers" message="Customer data is not connected yet." />;
      case "earnings":
        return <EmptyState title="Earnings" message="Earnings are not connected; no sample revenue is shown as real." />;
      case "reviews":
        return <EmptyState title="Reviews" message="Planner review data is not connected yet." />;
      case "business":
        return <EmptyState title="Business Profile" message="Business profile details will be available after profile persistence is connected." />;
      case "settings":
        return <EmptyState title="Settings" message="Planner settings are not available yet." />;
      case "messages":
        return <EmptyState title="Messages" message="Messaging is not available yet." />;
    }
  };

  return (
    <main className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link to="/" className="font-display text-xl font-extrabold">
            Tripp<span className="text-primary">nity</span>
          </Link>
          <Link to="/explore" className="text-sm font-semibold text-primary hover:underline">
            View marketplace
          </Link>
        </div>
      </header>
      <div className="container grid gap-6 py-6 md:grid-cols-[250px_minmax(0,1fr)]">
        <nav aria-label="Planner dashboard" className="flex gap-2 overflow-x-auto md:flex-col">
          {sections.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={activeSection === id ? "page" : undefined}
              onClick={() => setActiveSection(id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${
                activeSection === id
                  ? "bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <section className="min-w-0">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Travel Planner dashboard
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold">{section.label}</h1>
          </div>
          <PersistenceNotice
            title="Verification status unavailable"
            children="The live planner profile and verification policy have not been verified. This dashboard does not assume that you are verified."
          />
          {renderSection()}
        </section>
      </div>
    </main>
  );
};

export default PlannerDashboard;
