import React from "react";
import AdminBroadcastsTab from "./AdminBroadcastsTab.jsx";
import AdminAnalyticsTab from "./AdminAnalyticsTab.jsx";
import AdminFinanceTab from "./AdminFinanceTab.jsx";
import AdminReviewsTab from "./AdminReviewsTab.jsx";
import AdminRequestsTab from "./AdminRequestsTab.jsx";
import AdminBookingsTab from "./AdminBookingsTab.jsx";
import AdminCalendarTab from "./AdminCalendarTab.jsx";
import AdminServicesTab from "./AdminServicesTab.jsx";
import AdminStoriesTab from "./AdminStoriesTab.jsx";
import AdminLoyaltyTab from "./AdminLoyaltyTab.jsx";

export default function AdminTabContent({context}) {
  const {adminTab} = context;
  return (
    <>
      {adminTab === "broadcasts" && <AdminBroadcastsTab context={context} />}
      {adminTab === "analytics" && <AdminAnalyticsTab context={context} />}
      {adminTab === "finance" && <AdminFinanceTab context={context} />}
      {adminTab === "reviews" && <AdminReviewsTab context={context} />}
      {adminTab === "requests" && <AdminRequestsTab context={context} />}
      {adminTab === "bookings" && <AdminBookingsTab context={context} />}
      {adminTab === "calendar" && <AdminCalendarTab context={context} />}
      {adminTab === "services" && <AdminServicesTab context={context} />}
      {adminTab === "stories" && <AdminStoriesTab context={context} />}
      {adminTab === "loyalty" && <AdminLoyaltyTab context={context} />}
    </>
  );
}
