"use client";
import dynamic from "next/dynamic";
const Dashboard = dynamic(() => import("@/components/AdminDashboard"), { ssr: false });
export default function Admin() { return <Dashboard />; }
