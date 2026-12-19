import type { Metadata } from "next";
import { CameraApp } from "@/components/camera/CameraApp";

export const metadata: Metadata = {
  title: "Camera node",
  description:
    "Point any phone or shop camera at a lane. Cars and two-wheelers are counted on the device and only the number is sent. No video ever leaves.",
};

export default function CameraPage() {
  return <CameraApp />;
}
