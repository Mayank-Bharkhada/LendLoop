"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "../../convex/_generated/api";

export default function Home() {
  const [category, setCategory] = useState("");
  const tools = useQuery(api.tools.publicList, {
    category: category || undefined,
  });

  return (
    <main>
      <h1>LendLoop catalogue</h1>
      <p><Link href="/dashboard">Dashboard — list a tool or manage requests</Link></p>
      <p className="muted">
        Browse tools shared by the community. Sign in to list a tool or request
        a borrow.
      </p>

      <div className="card" style={{ marginBottom: "1rem" }}>
        <label htmlFor="category">Filter by category</label>
        <input
          id="category"
          placeholder="e.g. kitchen"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        />
      </div>

      {tools === undefined ? (
        <p>Loading catalogue…</p>
      ) : tools.length === 0 ? (
        <p className="muted">No tools found.</p>
      ) : (
        <ul className="tool-list">
          {tools.map((tool) => (
            <li key={tool._id} className="card tool-item">
              <strong>{tool.name}</strong>
              <span className="muted">{tool.category}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
