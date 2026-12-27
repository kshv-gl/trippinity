import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Compass,
  Heart,
  LayoutDashboard,
  Mail,
  Map,
  Settings,
  UserRound,
} from "lucide-react";

const sections = [
  { id: "overview", label: "Overview", Icon: LayoutDashboard },
  { id: "explore", label: "Explore Trips", Icon: Compass },
  { id: "bookings", label: "My Bookings", Icon: Map },
  { id: "wishlist", label: "Wishlist", Icon: Heart },
  { id: "messages", label: "Messages", Icon: Mail },
  { id: "preferences", label: "Travel Preferences", Icon: Settings },
  { id: "profile", label: "Profile Settings", Icon: UserRound },
] as const;

type SectionId = (typeof sections)[number]["id"];

const EmptyState = ({ title, message }: { title: string; message: string }) => (
  <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
    <h2 className="font-display text-lg font-bold">{title}</h2>
    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{message}</p>
  </div>
);

const ConsumerDashboard = () => {
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const section = sections.find((item) => item.id === activeSection) ?? sections[0];

  const renderSection = () => {
    switch (activeSection) {
      case "overview":
        return (
          <div className="space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-primary to-accent p-6 text-primary-foreground sm:p-8">
              <p className="text-sm font-medium opacity-90">Your next adventure starts here</p>
              <h1 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
                Find a trip that feels like you.
              </h1>
              <Link
                to="/explore"
                className="mt-5 inline-flex h-11 items-center rounded-xl bg-white px-4 text-sm font-bold text-primary hover:bg-white/90"
              >
                Explore trips
              </Link>
            </div>
            <EmptyState
              title="Your bookings will appear here"
              message="Booking information is not connected to this dashboard yet."
            />
          </div>
        );
      case "explore":
        return (
          <div className="space-y-4">
            <EmptyState
              title="Explore curated trips"
              message="Browse the existing trip listings and open any trip for its itinerary and details."
            />
            <Link to="/explore" className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              Browse trips
            </Link>
          </div>
        );
      case "bookings":
        return <EmptyState title="My Bookings" message="Booking data is not connected yet; no bookings are being shown as real." />;
      case "wishlist":
        return (
          <div className="space-y-4">
            <EmptyState title="Wishlist" message="Open your existing Favourites page to view saved trips." />
            <Link to="/favourites" className="inline-flex h-11 items-center rounded-xl border px-4 text-sm font-semibold hover:bg-muted">
              Open Favourites
            </Link>
          </div>
        );
      case "messages":
        return <EmptyState title="Messages" message="Messaging is not available yet." />;
      case "preferences":
        return <EmptyState title="Travel Preferences" message="Preferences will be available after profile persistence is connected." />;
      case "profile":
        return (
          <div className="space-y-4">
            <EmptyState title="Profile Settings" message="Use the current profile page to review your signed-in account." />
            <Link to="/profile" className="inline-flex h-11 items-center rounded-xl border px-4 text-sm font-semibold hover:bg-muted">
              Open profile
            </Link>
          </div>
        );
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
            Explore trips
          </Link>
        </div>
      </header>
      <div className="container grid gap-6 py-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Traveller dashboard" className="flex gap-2 overflow-x-auto md:flex-col">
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
              Traveller dashboard
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold">{section.label}</h1>
          </div>
          {renderSection()}
        </section>
      </div>
    </main>
  );
};

export default ConsumerDashboard;
