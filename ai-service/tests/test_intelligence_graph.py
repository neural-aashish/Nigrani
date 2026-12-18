from fastapi.testclient import TestClient

from app.main import AI_SERVICE_API_KEY, app


client = TestClient(app)
HEADERS = {"X-AI-Service-Key": AI_SERVICE_API_KEY} if AI_SERVICE_API_KEY else {}


def test_cross_project_cluster_discovery_distinguishes_anomalies_from_benign_contractors():
    payload = {
        "projects": [
            {
                "projectId": "NGR-TEST-001",
                "name": "Village A Road",
                "district": "Sikar",
                "village": "Village A",
                "status": "In Progress",
                "contractorName": "ABC Construction",
                "contractorReg": "RJ-ABC-101",
                "sanctionedBudget": 2000000,
                "fundsReleased": 1800000,
                "reportedExpenditure": 1600000,
                "physicalProgress": 40,
                "latitude": 27.25,
                "longitude": 75.17,
                "documents": [
                    {
                        "documentId": "doc1",
                        "title": "Road Earthwork Bill",
                        "documentType": "Tax Invoice",
                        "referenceNumber": "INV-1045",
                    }
                ],
            },
            {
                "projectId": "NGR-TEST-002",
                "name": "Village B Road",
                "district": "Sikar",
                "village": "Village B",
                "status": "Flagged for Review",
                "contractorName": "ABC Construction",
                "contractorReg": "RJ-ABC-101",
                "sanctionedBudget": 1500000,
                "fundsReleased": 1200000,
                "reportedExpenditure": 900000,
                "physicalProgress": 55,
                "latitude": 27.41,
                "longitude": 75.32,
                "documents": [
                    {
                        "documentId": "doc2",
                        "title": "Aggregate Supply Invoice",
                        "documentType": "Tax Invoice",
                        "referenceNumber": "INV-1045",
                    }
                ],
            },
            {
                "projectId": "NGR-TEST-003",
                "name": "Village C Road",
                "district": "Sikar",
                "village": "Village C",
                "status": "In Progress",
                "contractorName": "ABC Construction",
                "contractorReg": "RJ-ABC-101",
                "sanctionedBudget": 2500000,
                "fundsReleased": 1500000,
                "reportedExpenditure": 1100000,
                "physicalProgress": 50,
                "latitude": 27.58,
                "longitude": 75.44,
                "documents": [
                    {
                        "documentId": "doc3",
                        "title": "Unique Road Bill",
                        "documentType": "Tax Invoice",
                        "referenceNumber": "INV-2099",
                    }
                ],
            },
            {
                "projectId": "NGR-CLEAN-004",
                "name": "Jaipur Clean Drain A",
                "district": "Jaipur",
                "village": "Chaksu",
                "status": "Completed",
                "contractorName": "Clean Builders",
                "contractorReg": "RJ-CLN-900",
                "sanctionedBudget": 1000000,
                "fundsReleased": 1000000,
                "reportedExpenditure": 980000,
                "physicalProgress": 100,
                "latitude": 26.6,
                "longitude": 75.94,
                "documents": [
                    {
                        "documentId": "doc4",
                        "title": "Clean Drain MB",
                        "documentType": "Measurement Book",
                        "referenceNumber": "MB-4001",
                    }
                ],
            },
            {
                "projectId": "NGR-CLEAN-005",
                "name": "Jaipur Clean Culvert B",
                "district": "Jaipur",
                "village": "Muhana",
                "status": "Completed",
                "contractorName": "Clean Builders",
                "contractorReg": "RJ-CLN-900",
                "sanctionedBudget": 1200000,
                "fundsReleased": 1200000,
                "reportedExpenditure": 1150000,
                "physicalProgress": 100,
                "latitude": 26.78,
                "longitude": 75.74,
                "documents": [
                    {
                        "documentId": "doc5",
                        "title": "Clean Culvert MB",
                        "documentType": "Measurement Book",
                        "referenceNumber": "MB-4002",
                    }
                ],
            },
        ],
        "evidences": [
            {
                "recordId": "ev1",
                "projectId": "NGR-TEST-001",
                "title": "Paving Photo 1",
                "stage": "During",
                "imageUrl": "/evidence/field-road-paving.jpg",
                "sha256Checksum": "aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff66667777888899990001",
                "perceptualHash": "e4f1ce1a906b19f8",
                "latitude": 27.2501,
                "longitude": 75.1701,
                "gpsDriftMeters": 14.0,
            },
            {
                "recordId": "ev2",
                "projectId": "NGR-TEST-002",
                "title": "Paving Photo Recompressed",
                "stage": "During",
                "imageUrl": "/evidence/field-road-paving.jpg",
                "sha256Checksum": "aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff66667777888899990002",
                "perceptualHash": "e4f1ce1a906b19fa",
                "latitude": 27.4125,
                "longitude": 75.3230,
                "gpsDriftMeters": 240.5,
            },
            {
                "recordId": "ev3",
                "projectId": "NGR-CLEAN-004",
                "title": "Clean Drain Photo",
                "stage": "After",
                "imageUrl": "/evidence/field-reservoir-pond.jpg",
                "sha256Checksum": "bbbb1111bbbb2222cccc3333dddd4444eeee5555ffff66667777888899990004",
                "perceptualHash": "0f0f0f0f0f0f0f0f",
                "latitude": 26.6001,
                "longitude": 75.9401,
                "gpsDriftMeters": 5.0,
            },
        ],
    }

    res = client.post("/analyze-intelligence-graph", headers=HEADERS, json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "NetworkX" in data["engine"]
    assert data["summary"]["suspiciousClustersCount"] == 1
    assert data["summary"]["crossProjectReusedImageGroups"] == 1
    assert data["summary"]["repeatedInvoiceRefs"] == 1
    assert data["summary"]["benignSharedContractorsCount"] == 1

    cluster = data["clusters"][0]
    assert set(cluster["projectIds"]) == {"NGR-TEST-001", "NGR-TEST-002", "NGR-TEST-003"}
    assert cluster["signalFlags"]["imageReuse"] is True
    assert cluster["signalFlags"]["repeatedInvoice"] is True
    assert cluster["signalFlags"]["locationAnomaly"] is True
    assert cluster["signalFlags"]["financialVariance"] is True
    assert cluster["suspicionScore"] >= 80

    # Benign shared contractor should NOT appear inside suspicious clusters
    assert data["benignSharedContractors"][0]["contractorName"] == "Clean Builders"


def test_extract_invoice_endpoint_parses_invoice_number_gstin_and_amount():
    res = client.post(
        "/extract-invoice",
        headers=HEADERS,
        json={
            "file_name": "tax_bill_1045.txt",
            "raw_text": (
                "ABC Constructions Pvt Ltd\n"
                "GSTIN: 08AABCU9603R1ZM\n"
                "Invoice No: INV-RJ-2026-1045\n"
                "Date: 2026-11-18\n"
                "Total Claimed: Rs. 5,40,000.00\n"
            ),
        },
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["success"] is True
    assert payload["primaryInvoiceNumber"] == "INV-RJ-2026-1045"
    assert "08AABCU9603R1ZM" in payload["gstins"]
    assert "5,40,000.00" in payload["amountsFound"]
