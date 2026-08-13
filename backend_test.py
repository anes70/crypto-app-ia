#!/usr/bin/env python3
"""
Backend API Tests for Ledger Room - Portfolio Compare Endpoint
Tests POST /api/portfolio/compare and regression tests for existing endpoints
"""

import requests
import json
import sys
import time

# Base URL from environment
BASE_URL = "https://crypto-app-16.preview.emergentagent.com"
API_URL = f"{BASE_URL}/api"

# Test wallets
WETH_BASE = "0x4200000000000000000000000000000000000006"  # WETH contract on Base - should have value
VITALIK_BASE = "0xd8dA6BF26964aF9D7eEd9e03E62B94F6DcE9c1cE"  # Vitalik on Base - has 0 ETH (NORMAL)
SOLANA_WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM"  # Valid Solana wallet

# Generous timeout for external API calls
TIMEOUT = 60

def print_test_header(test_name):
    print(f"\n{'='*80}")
    print(f"TEST: {test_name}")
    print(f"{'='*80}")

def print_success(message):
    print(f"✅ SUCCESS: {message}")

def print_error(message):
    print(f"❌ ERROR: {message}")

def print_info(message):
    print(f"ℹ️  INFO: {message}")

# =============================================================================
# Test 1: Health Check (Regression)
# =============================================================================
def test_health_check():
    print_test_header("Health Check - GET /api/health")
    try:
        response = requests.get(f"{API_URL}/health", timeout=10)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            return False
        
        data = response.json()
        print_info(f"Response: {json.dumps(data, indent=2)}")
        
        if not data.get('ok'):
            print_error("Expected 'ok: true' in response")
            return False
        
        print_success("Health check passed")
        return True
    except Exception as e:
        print_error(f"Health check failed: {str(e)}")
        return False

# =============================================================================
# Test 2: Portfolio Endpoint (Regression)
# =============================================================================
def test_portfolio_endpoint():
    print_test_header("Portfolio Endpoint - POST /api/portfolio")
    try:
        payload = {
            "addresses": {
                "base": [WETH_BASE]
            }
        }
        print_info(f"Request: {json.dumps(payload, indent=2)}")
        
        response = requests.post(f"{API_URL}/portfolio", json=payload, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            print_info(f"Response: {response.text[:500]}")
            return False
        
        data = response.json()
        print_info(f"Response keys: {list(data.keys())}")
        
        if 'positions' not in data:
            print_error("Expected 'positions' in response")
            return False
        
        print_info(f"Number of positions: {len(data['positions'])}")
        print_success("Portfolio endpoint passed")
        return True
    except Exception as e:
        print_error(f"Portfolio endpoint failed: {str(e)}")
        return False

# =============================================================================
# Test 3: Compare - 2 Valid Base Wallets
# =============================================================================
def test_compare_two_base_wallets():
    print_test_header("Compare - 2 Valid Base Wallets")
    try:
        payload = {
            "wallets": [
                {"chain": "base", "address": WETH_BASE},
                {"chain": "base", "address": VITALIK_BASE}
            ]
        }
        print_info(f"Request: {json.dumps(payload, indent=2)}")
        
        response = requests.post(f"{API_URL}/portfolio/compare", json=payload, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            print_info(f"Response: {response.text[:500]}")
            return False
        
        data = response.json()
        print_info(f"Response keys: {list(data.keys())}")
        
        # Check structure
        if 'wallets' not in data:
            print_error("Expected 'wallets' in response")
            return False
        
        if 'fetchedAt' not in data:
            print_error("Expected 'fetchedAt' in response")
            return False
        
        wallets = data['wallets']
        if len(wallets) != 2:
            print_error(f"Expected 2 wallets, got {len(wallets)}")
            return False
        
        # Check order preservation
        if wallets[0]['address'].lower() != WETH_BASE.lower():
            print_error(f"Expected first wallet to be {WETH_BASE}, got {wallets[0]['address']}")
            return False
        
        if wallets[1]['address'].lower() != VITALIK_BASE.lower():
            print_error(f"Expected second wallet to be {VITALIK_BASE}, got {wallets[1]['address']}")
            return False
        
        # Check WETH wallet structure and value
        weth_wallet = wallets[0]
        print_info(f"WETH Wallet: {json.dumps(weth_wallet, indent=2)}")
        
        required_fields = ['chain', 'address', 'totalValueUsd', 'change24hUsd', 'change24hPct', 'tokenCount', 'topTokens']
        for field in required_fields:
            if field not in weth_wallet:
                print_error(f"Missing field '{field}' in WETH wallet")
                return False
        
        if weth_wallet['totalValueUsd'] <= 0:
            print_error(f"WETH wallet should have totalValueUsd > 0, got {weth_wallet['totalValueUsd']}")
            return False
        
        print_success(f"WETH wallet has totalValueUsd: ${weth_wallet['totalValueUsd']:,.2f}")
        
        # Check Vitalik wallet (can have 0 value - this is NORMAL)
        vitalik_wallet = wallets[1]
        print_info(f"Vitalik Wallet: {json.dumps(vitalik_wallet, indent=2)}")
        
        for field in required_fields:
            if field not in vitalik_wallet:
                print_error(f"Missing field '{field}' in Vitalik wallet")
                return False
        
        if vitalik_wallet['totalValueUsd'] == 0:
            print_info("Vitalik wallet has 0 ETH on Base - this is NORMAL, not a bug")
        else:
            print_info(f"Vitalik wallet has totalValueUsd: ${vitalik_wallet['totalValueUsd']:,.2f}")
        
        # Check topTokens structure
        if len(weth_wallet['topTokens']) > 0:
            token = weth_wallet['topTokens'][0]
            token_fields = ['symbol', 'logo', 'valueUsd', 'priceChange24h', 'pct']
            for field in token_fields:
                if field not in token:
                    print_error(f"Missing field '{field}' in topToken")
                    return False
            print_info(f"Top token in WETH wallet: {token['symbol']} (${token['valueUsd']:,.2f})")
        
        print_success("Compare with 2 Base wallets passed")
        return True
    except Exception as e:
        print_error(f"Compare 2 Base wallets failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Test 4: Compare - Mix Solana + Base
# =============================================================================
def test_compare_mixed_chains():
    print_test_header("Compare - Mix Solana + Base")
    try:
        payload = {
            "wallets": [
                {"chain": "solana", "address": SOLANA_WALLET},
                {"chain": "base", "address": WETH_BASE}
            ]
        }
        print_info(f"Request: {json.dumps(payload, indent=2)}")
        
        response = requests.post(f"{API_URL}/portfolio/compare", json=payload, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            print_info(f"Response: {response.text[:500]}")
            return False
        
        data = response.json()
        
        if 'wallets' not in data:
            print_error("Expected 'wallets' in response")
            return False
        
        wallets = data['wallets']
        if len(wallets) != 2:
            print_error(f"Expected 2 wallets, got {len(wallets)}")
            return False
        
        # Check chains
        if wallets[0]['chain'] != 'solana':
            print_error(f"Expected first wallet to be Solana, got {wallets[0]['chain']}")
            return False
        
        if wallets[1]['chain'] != 'base':
            print_error(f"Expected second wallet to be Base, got {wallets[1]['chain']}")
            return False
        
        print_info(f"Solana wallet: ${wallets[0]['totalValueUsd']:,.2f}")
        print_info(f"Base wallet: ${wallets[1]['totalValueUsd']:,.2f}")
        
        print_success("Compare with mixed chains passed")
        return True
    except Exception as e:
        print_error(f"Compare mixed chains failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Test 5: Compare - Only 1 Wallet (Should Fail)
# =============================================================================
def test_compare_single_wallet():
    print_test_header("Compare - Single Wallet (Should Return 400)")
    try:
        payload = {
            "wallets": [
                {"chain": "base", "address": WETH_BASE}
            ]
        }
        print_info(f"Request: {json.dumps(payload, indent=2)}")
        
        response = requests.post(f"{API_URL}/portfolio/compare", json=payload, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 400:
            print_error(f"Expected 400, got {response.status_code}")
            return False
        
        data = response.json()
        print_info(f"Response: {json.dumps(data, indent=2)}")
        
        if 'error' not in data:
            print_error("Expected 'error' field in response")
            return False
        
        print_success(f"Correctly returned 400 with error: {data['error']}")
        return True
    except Exception as e:
        print_error(f"Single wallet test failed: {str(e)}")
        return False

# =============================================================================
# Test 6: Compare - Empty Body (Should Fail)
# =============================================================================
def test_compare_empty_body():
    print_test_header("Compare - Empty Body (Should Return 400)")
    try:
        # Test with empty object
        payload = {}
        print_info(f"Request: {json.dumps(payload, indent=2)}")
        
        response = requests.post(f"{API_URL}/portfolio/compare", json=payload, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 400:
            print_error(f"Expected 400, got {response.status_code}")
            return False
        
        data = response.json()
        print_info(f"Response: {json.dumps(data, indent=2)}")
        
        if 'error' not in data:
            print_error("Expected 'error' field in response")
            return False
        
        print_success(f"Correctly returned 400 with error: {data['error']}")
        return True
    except Exception as e:
        print_error(f"Empty body test failed: {str(e)}")
        return False

# =============================================================================
# Test 7: Compare - Invalid Addresses (Should Fail)
# =============================================================================
def test_compare_invalid_addresses():
    print_test_header("Compare - Invalid Addresses (Should Return 400)")
    try:
        payload = {
            "wallets": [
                {"chain": "base", "address": "abc"},
                {"chain": "solana", "address": "0x123"}
            ]
        }
        print_info(f"Request: {json.dumps(payload, indent=2)}")
        
        response = requests.post(f"{API_URL}/portfolio/compare", json=payload, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 400:
            print_error(f"Expected 400, got {response.status_code}")
            return False
        
        data = response.json()
        print_info(f"Response: {json.dumps(data, indent=2)}")
        
        if 'error' not in data:
            print_error("Expected 'error' field in response")
            return False
        
        print_success(f"Correctly returned 400 with error: {data['error']}")
        return True
    except Exception as e:
        print_error(f"Invalid addresses test failed: {str(e)}")
        return False

# =============================================================================
# Main Test Runner
# =============================================================================
def main():
    print("\n" + "="*80)
    print("LEDGER ROOM - BACKEND API TESTS")
    print("Testing POST /api/portfolio/compare endpoint")
    print("="*80)
    
    tests = [
        ("Health Check", test_health_check),
        ("Portfolio Endpoint (Regression)", test_portfolio_endpoint),
        ("Compare - 2 Base Wallets", test_compare_two_base_wallets),
        ("Compare - Mixed Chains", test_compare_mixed_chains),
        ("Compare - Single Wallet", test_compare_single_wallet),
        ("Compare - Empty Body", test_compare_empty_body),
        ("Compare - Invalid Addresses", test_compare_invalid_addresses)
    ]
    
    results = []
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
            time.sleep(1)  # Brief pause between tests
        except Exception as e:
            print_error(f"Test '{test_name}' crashed: {str(e)}")
            results.append((test_name, False))
    
    # Summary
    print("\n" + "="*80)
    print("TEST SUMMARY")
    print("="*80)
    
    passed = sum(1 for _, result in results if result)
    total = len(results)
    
    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status}: {test_name}")
    
    print(f"\nTotal: {passed}/{total} tests passed")
    
    if passed == total:
        print("\n🎉 All tests passed!")
        return 0
    else:
        print(f"\n⚠️  {total - passed} test(s) failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())
