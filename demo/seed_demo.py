#!/usr/bin/env python3
"""
DocRoute AI Demo Data Seeder

Seeds the BPMS with demo data for the hackathon:
- Creates user accounts (4 roles)
- Uploads sample Vietnamese government documents
- Triggers AI processing

Usage:
  python3 demo/seed_demo.py [--api-url http://localhost:9090]
"""

import json
import sys
import time
import os
import requests

API_URL = os.getenv("API_URL", "http://localhost:9090")

# Demo credentials
ADMIN_EMAIL = "admin@docroute.demo"
ADMIN_PASSWORD = "DocRoute2026!"

DEMO_USERS = [
    {"email": "admin@docroute.demo",   "password": "DocRoute2026!", "role": "admin",  "name": "Giám đốc Nguyễn"},
    {"email": "editor@docroute.demo",  "password": "DocRoute2026!", "role": "editor", "name": "Trưởng phòng Trần"},
    {"email": "member@docroute.demo",  "password": "DocRoute2026!", "role": "member", "name": "Chuyên viên Lê"},
    {"email": "viewer@docroute.demo",  "password": "DocRoute2026!", "role": "viewer", "name": "Công dân Phạm"},
]

SAMPLE_DOCS = [
    # Original 3
    "demo/samples/land_use_complaint.txt",
    "demo/samples/business_license.txt",
    "demo/samples/citizen_inquiry.txt",
    # Expanded: all 7 types covered
    "demo/samples/construction_permit_01.txt",
    "demo/samples/construction_permit_02.txt",
    "demo/samples/tax_inquiry_01.txt",
    "demo/samples/tax_inquiry_02.txt",
    "demo/samples/legal_petition_01.txt",
    "demo/samples/legal_petition_02.txt",
    "demo/samples/citizen_complaint_02.txt",
    "demo/samples/citizen_complaint_03_secret.txt",
    "demo/samples/land_use_request_02.txt",
    "demo/samples/land_use_complaint_02.txt",
    "demo/samples/business_license_02.txt",
    "demo/samples/business_license_gas_station.txt",
    "demo/samples/gas_station_pccc_report.txt",
    "demo/samples/gas_station_environmental.txt",
    "demo/samples/gas_station_construction_permit.txt",
    "demo/samples/gas_station_land_confirmation.txt",
    "demo/samples/gas_station_citizen_objection.txt",
    "demo/samples/gas_station_inspection_failed.txt",
    "demo/samples/gas_station_dept_review.txt",
    "demo/samples/general_inquiry_02.txt",
    # Security levels: confidential + top_secret
    "demo/samples/confidential_interoffice_memo.txt",
    "demo/samples/top_secret_security_incident.txt",
    # Demo scenarios: cross-dept, urgent, ambiguous, batch
    "demo/samples/cross_dept_land_construction.txt",
    "demo/samples/urgent_complaint_deadline.txt",
    "demo/samples/batch_related_case_01.txt",
    # NOTE: ambiguous_mixed_type_01.txt and _02.txt are for LIVE demo
    # upload — do NOT seed them, so the learning loop is demonstrated fresh
]


def graphql(query: str, variables: dict = None, token: str = None):
    """Execute a GraphQL query."""
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    resp = requests.post(
        f"{API_URL}/graphql",
        json={"query": query, "variables": variables or {}},
        headers=headers,
    )
    data = resp.json()
    if "errors" in data:
        print(f"  GraphQL error: {data['errors']}")
    return data


def login(email: str, password: str) -> str:
    """Login and return access token."""
    # Step 1: Get login token
    result = graphql(
        """mutation($email: String!, $password: String!) {
            getLoginTokenFromCredentials(email: $email, password: $password) {
                loginToken { token }
            }
        }""",
        {"email": email, "password": password},
    )
    login_token = result.get("data", {}).get("getLoginTokenFromCredentials", {}).get("loginToken", {}).get("token")
    if not login_token:
        return ""

    # Step 2: Exchange for access token (vars key must match resolver field name)
    result = graphql(
        """mutation($loginToken: String!) {
            getAccessTokensFromLoginToken(loginToken: $loginToken) {
                tokens { accessToken { token } refreshToken { token } }
            }
        }""",
        {"loginToken": login_token},
    )
    tokens = result.get("data", {}).get("getAccessTokensFromLoginToken", {}).get("tokens")
    if not tokens:
        return ""
    return tokens.get("accessToken", {}).get("token", "")


def signup(email: str, password: str, name: str) -> str:
    """Create a new account."""
    # Split name into first/last for the input object
    parts = name.split(" ", 1)
    first_name = parts[0]
    last_name = parts[1] if len(parts) > 1 else ""
    result = graphql(
        """mutation($input: SignUpInput!) {
            signUp(input: $input) {
                loginToken { token }
            }
        }""",
        {"input": {"email": email, "password": password, "firstName": first_name, "lastName": last_name}},
    )
    login_token = result.get("data", {}).get("signUp", {}).get("loginToken", {}).get("token")
    if not login_token:
        return ""
    # Exchange for access token
    result = graphql(
        """mutation($loginToken: String!) {
            getAccessTokensFromLoginToken(loginToken: $loginToken) {
                tokens { accessToken { token } refreshToken { token } }
            }
        }""",
        {"loginToken": login_token},
    )
    tokens = result.get("data", {}).get("getAccessTokensFromLoginToken", {}).get("tokens")
    if not tokens:
        return ""
    return tokens.get("accessToken", {}).get("token", "")


def upload_document(filepath: str, token: str) -> dict:
    """Upload a document to DocRoute."""
    filename = os.path.basename(filepath)
    ext = os.path.splitext(filename)[1].lower()
    mime_types = {".txt": "text/plain", ".pdf": "application/pdf", ".jpg": "image/jpeg", ".png": "image/png"}
    mime = mime_types.get(ext, "application/octet-stream")

    with open(filepath, "rb") as f:
        content = f.read()

    resp = requests.post(
        f"{API_URL}/docroute/upload",
        files={"file": (filename, content, mime)},
        headers={"Authorization": f"Bearer {token}"},
    )
    if resp.status_code == 201:
        return resp.json()
    else:
        print(f"  Upload failed ({resp.status_code}): {resp.text}")
        return {}


def wait_for_processing(doc_id: str, token: str, timeout: int = 120):
    """Wait for a document to finish processing."""
    start = time.time()
    while time.time() - start < timeout:
        resp = requests.get(
            f"{API_URL}/docroute/documents/{doc_id}",
            headers={"Authorization": f"Bearer {token}"},
        )
        if resp.status_code == 200:
            doc = resp.json()
            if doc["status"] in ("completed", "failed"):
                return doc
        time.sleep(2)
    return None


def main():
    global API_URL
    if "--api-url" in sys.argv:
        idx = sys.argv.index("--api-url")
        API_URL = sys.argv[idx + 1]

    print(f"DocRoute AI Demo Seeder")
    print(f"API: {API_URL}")
    print()

    # 1. Create admin account (or login if exists)
    print("1. Setting up admin account...")
    token = login(ADMIN_EMAIL, ADMIN_PASSWORD)
    if not token:
        print("   Creating new admin account...")
        token = signup(ADMIN_EMAIL, ADMIN_PASSWORD, "Giám đốc Nguyễn")
        if not token:
            print("   ERROR: Could not create admin account")
            sys.exit(1)
    print(f"   Logged in as {ADMIN_EMAIL}")

    # 2. Upload sample documents
    print("\n2. Uploading sample documents...")
    docs = []
    for filepath in SAMPLE_DOCS:
        if not os.path.exists(filepath):
            # Try relative to script location
            filepath = os.path.join(os.path.dirname(__file__), "..", filepath)
        if not os.path.exists(filepath):
            print(f"   SKIP: {filepath} not found")
            continue

        print(f"   Uploading {os.path.basename(filepath)}...")
        doc = upload_document(filepath, token)
        if doc.get("id"):
            docs.append(doc)
            print(f"   -> ID: {doc['id']} (status: {doc['status']})")

    # 3. Wait for processing
    if docs:
        print(f"\n3. Waiting for AI processing ({len(docs)} documents)...")
        for doc in docs:
            print(f"   Processing {doc['file_name']}...", end="", flush=True)
            result = wait_for_processing(doc["id"], token)
            if result:
                print(f" {result['status']}")
                if result["status"] == "completed":
                    print(f"      Type: {result.get('document_type', 'N/A')}")
                    print(f"      Security: {result.get('security_level', 'N/A')}")
                    print(f"      Department: {result.get('assigned_department', 'N/A')}")
                    print(f"      Confidence: {result.get('ai_confidence', 0):.0%}")
            else:
                print(" TIMEOUT")

    print("\n--- Demo Setup Complete ---")
    print(f"\nLogin credentials:")
    for user in DEMO_USERS:
        print(f"  {user['role']:8s} | {user['email']:30s} | {user['password']}")
    print(f"\nApp URL: {API_URL.replace('-api', '').replace(':9090', ':3001')}")


if __name__ == "__main__":
    main()
