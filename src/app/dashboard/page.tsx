"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

type RequestView = {
  _id: Id<"borrowRequests">;
  toolName: string;
  startDate: string;
  endDate: string;
  status: string;
  counterpartName: string;
};

function CreateListing() {
  const createListing = useMutation(api.tools.createListing);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await createListing({ name, category, description: description || undefined });
      setName("");
      setCategory("");
      setDescription("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create listing.");
    }
  }

  return (
    <section className="card">
      <h2>List a tool</h2>
      <form className="form-grid" onSubmit={submit}>
        <div>
          <label htmlFor="name">Name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="category">Category</label>
          <input id="category" value={category} onChange={(e) => setCategory(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="description">Description (optional)</label>
          <input id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button type="submit">Create listing</button>
        {error && <p className="error">{error}</p>}
      </form>
    </section>
  );
}

function AvailabilitySearch() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selected, setSelected] = useState<Id<"listings"> | null>(null);
  const [error, setError] = useState("");
  const requestBorrow = useMutation(api.borrowRequests.create);
  const available = useQuery(api.listings.listAvailable, {
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  async function request(listingId: Id<"listings">) {
    setError("");
    try {
      await requestBorrow({ listingId, startDate, endDate });
      setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request this tool.");
    }
  }

  return (
    <section className="card">
      <h2>Find an available tool</h2>
      <p className="muted">Leave dates blank to see everything currently available.</p>
      <div className="form-grid">
        <div>
          <label htmlFor="start">Start date</label>
          <input id="start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="end">End date</label>
          <input id="end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>
      {available === undefined ? (
        <p>Loading…</p>
      ) : (
        <ul className="tool-list">
          {available.map((listing) => (
            <li key={listing._id} className="card tool-item">
              <span>
                <strong>{listing.name}</strong> <span className="muted">{listing.category}</span>
              </span>
              {startDate && endDate ? (
                selected === listing._id ? (
                  <button onClick={() => request(listing._id)}>Confirm request</button>
                ) : (
                  <button onClick={() => setSelected(listing._id)}>Request</button>
                )
              ) : (
                <span className="muted">Pick dates to request</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

function MyListings({
  listings,
}: {
  listings:
    | Array<{
        _id: string;
        name: string;
        category: string;
        description: string | null;
        status: string | null;
      }>
    | undefined;
}) {
  return (
    <section className="card">
      <h2>My listings</h2>
      {listings === undefined ? (
        <p>Loading…</p>
      ) : listings.length === 0 ? (
        <p className="muted">You have not listed a tool yet.</p>
      ) : (
        <ul className="tool-list">
          {listings.map((listing) => (
            <li key={listing._id} className="card">
              <strong>{listing.name}</strong>
              <p className="muted">
                {listing.category} · {listing.status ?? "no listing"}
              </p>
              {listing.description && <p>{listing.description}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RequestList({
  title,
  requests,
  incoming,
}: {
  title: string;
  requests: RequestView[] | undefined;
  incoming?: boolean;
}) {
  const approve = useMutation(api.borrowRequests.approve);
  const decline = useMutation(api.borrowRequests.decline);
  const markReturned = useMutation(api.borrowRequests.markReturned);

  return (
    <section className="card">
      <h2>{title}</h2>
      {requests === undefined ? (
        <p>Loading…</p>
      ) : requests.length === 0 ? (
        <p className="muted">Nothing here yet.</p>
      ) : (
        <ul className="tool-list">
          {requests.map((request) => (
            <li key={request._id} className="card">
              <strong>{request.toolName}</strong>
              <p className="muted">
                {request.startDate} → {request.endDate} · {request.status} · {request.counterpartName}
              </p>
              {incoming && (
                <div className="row">
                  {request.status === "pending" && (
                    <>
                      <button onClick={() => void approve({ requestId: request._id })}>Approve</button>
                      <button onClick={() => void decline({ requestId: request._id })}>Decline</button>
                    </>
                  )}
                  {request.status === "approved" && (
                    <button onClick={() => void markReturned({ requestId: request._id })}>
                      Mark returned
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Dashboard() {
  const mine = useQuery(api.tools.listMine);
  const myRequests = useQuery(api.borrowRequests.listMine);
  const incoming = useQuery(api.borrowRequests.listIncoming);

  return (
    <main>
      <h1>Your LendLoop dashboard</h1>
      <div style={{ marginBottom: "1rem" }}>
        <CreateListing />
      </div>
      <AvailabilitySearch />
      <div style={{ display: "grid", gap: "1rem", marginTop: "1rem" }}>
        <MyListings listings={mine} />
        <RequestList title="My requests" requests={myRequests} />
        <RequestList title="Incoming requests" requests={incoming} incoming />
      </div>
    </main>
  );
}

export default function DashboardPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const ensure = useMutation(api.users.ensure);

  useEffect(() => {
    if (isSignedIn) void ensure({});
  }, [isSignedIn, ensure]);

  if (!isLoaded) {
    return <main><p>Loading session…</p></main>;
  }
  if (!isSignedIn) {
    return (
      <main>
        <h1>LendLoop</h1>
        <p>Sign in to list tools and manage borrow requests.</p>
        <Link href="/sign-in">Sign in</Link>
        <p><Link href="/">Back to the public catalogue</Link></p>
      </main>
    );
  }
  return <Dashboard />;
}
