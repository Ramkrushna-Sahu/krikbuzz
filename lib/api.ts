"use client";

import axios from "axios";
import { getToken } from "@/lib/client-auth";

export const api = axios.create({
    baseURL: "",
    headers: {
        "Content-Type": "application/json",
    },
    timeout: 15000,
});

api.interceptors.request.use((config) => {
    const token = getToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});