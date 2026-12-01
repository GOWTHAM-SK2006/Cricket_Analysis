"use client";

import ClubsDirectoryView from "@/components/admin/ClubsDirectoryView";

export default function AdminActiveClubsPage() {
  return (
    <ClubsDirectoryView
      initialStatusFilter="ACTIVE"
      pageTitle="Active Clubs"
      badgeLabel="Live Active Subscriptions"
    />
  );
}
