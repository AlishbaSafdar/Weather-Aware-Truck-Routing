import { useEffect, useState } from "react";

export default function App() {
  const [msg, setMsg] = useState("loading...");

  useEffect(() => {
    fetch("http://localhost:8000/api/ping/")
      .then((r) => r.json())
      .then((d) => setMsg(d.message))
      .catch(() => setMsg("Could not reach backend"));
  }, []);

  return <h1>{msg}</h1>;
}