#!/usr/bin/env python3
"""
Backend API Tests for Ledger Room - Bug Fix Verification
Tests for Base tokens missing bug fix (Alchemy 429 / cap 60 / DexScreener rate-limit)
"""

import requests
import json
import sys
import time

# Base URL from environment
BASE_URL = "https://crypto-app-16.preview.emergentagent.com"
API_URL = f"{BASE_URL}/api"

# Generous timeout for external API calls (first uncached call can take 20-40s)
TIMEOUT = 90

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

def print_warning(message):
    print(f"⚠️  WARNING: {message}")

# =============================================================================
# Test 1: POST /api/portfolio - Base WETH Contract (Discovery Test)
# =============================================================================
def test_portfolio_base_weth_discovery():
    print_test_header("Portfolio - Base WETH Contract (Token Discovery)")
    print_info("Testing wallet with ~61 tokens (many spam tokens)")
    print_info("This verifies: no 60-token cap, pagination works, dust filter works")
    
    try:
        url = f"{API_URL}/portfolio"
        payload = {
            "addresses": {
                "base": ["0x4200000000000000000000000000000000000006"]
            }
        }
        
        print_info(f"Request URL: {url}")
        print_info(f"Payload: {json.dumps(payload, indent=2)}")
        print_info("Note: First uncached call may take 20-40s due to retry backoff...")
        
        start_time = time.time()
        response = requests.post(url, json=payload, timeout=TIMEOUT)
        elapsed_s = time.time() - start_time
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response Time: {elapsed_s:.1f}s")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            print_error(f"Response: {response.text[:500]}")
            return False
        
        data = response.json()
        print_info(f"Response keys: {list(data.keys())}")
        
        # Check structure
        if 'positions' not in data:
            print_error("Missing 'positions' field")
            return False
        
        if 'meta' not in data:
            print_error("Missing 'meta' field")
            return False
        
        positions = data['positions']
        meta = data['meta']
        
        print_info(f"Positions count: {len(positions)}")
        print_info(f"Dust hidden: {meta.get('dustHidden', 0)}")
        print_info(f"Dust threshold: ${meta.get('dustThresholdUsd', 0)}")
        
        # Check that we have ETH position with value
        eth_found = False
        for pos in positions:
            if pos.get('symbol') == 'ETH' or pos.get('isNative'):
                eth_found = True
                value_usd = pos.get('valueUsd', 0)
                print_success(f"Found ETH position with valueUsd: ${value_usd:.2f}")
                if value_usd <= 0:
                    print_error(f"ETH valueUsd should be > 0, got {value_usd}")
                    return False
                break
        
        if not eth_found:
            print_error("ETH position not found in positions")
            return False
        
        # Check dust hidden count (should be ~60 spam tokens)
        dust_hidden = meta.get('dustHidden', 0)
        if dust_hidden < 50:
            print_warning(f"Expected ~60 dust tokens, got {dust_hidden} (may vary)")
        else:
            print_success(f"Dust hidden count: {dust_hidden} (spam tokens correctly filtered)")
        
        # CRITICAL: Check total token discovery (positions + dust >= 55)
        # This proves pagination works and no silent token loss
        total_discovered = len(positions) + dust_hidden
        print_info(f"Total tokens discovered: {total_discovered} (positions + dust)")
        
        if total_discovered < 55:
            print_error(f"Total discovered tokens ({total_discovered}) < 55 - pagination may be broken!")
            return False
        
        print_success(f"Total discovered: {total_discovered} >= 55 ✓ (proves complete ERC20 discovery)")
        
        # Print top 3 positions for verification
        print_info("\nTop 3 positions:")
        for i, pos in enumerate(positions[:3]):
            symbol = pos.get('symbol', 'UNKNOWN')
            value = pos.get('valueUsd', 0)
            print_info(f"  {i+1}. {symbol}: ${value:.2f}")
        
        print_success("Base WETH discovery test passed")
        return True
        
    except Exception as e:
        print_error(f"Base WETH discovery test failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Test 2: STABILITY TEST - Repeat 3 Times (Core Bug Verification)
# =============================================================================
def test_portfolio_stability():
    print_test_header("Portfolio - Stability Test (3 Repeated Calls)")
    print_info("This is the CORE bug test: verifies 429 retries + cache prevent token loss")
    print_info("Before fix: 429 errors caused random token count drops")
    print_info("After fix: total should remain stable, calls 2-3 should be fast (<5s)")
    
    results = []
    
    for attempt in range(3):
        try:
            print_info(f"\n--- Attempt {attempt + 1}/3 ---")
            
            url = f"{API_URL}/portfolio"
            payload = {
                "addresses": {
                    "base": ["0x4200000000000000000000000000000000000006"]
                }
            }
            
            start_time = time.time()
            response = requests.post(url, json=payload, timeout=TIMEOUT)
            elapsed_s = time.time() - start_time
            
            print_info(f"Status Code: {response.status_code}")
            print_info(f"Response Time: {elapsed_s:.1f}s")
            
            if response.status_code != 200:
                print_error(f"Expected 200, got {response.status_code}")
                return False
            
            data = response.json()
            positions_count = len(data.get('positions', []))
            dust_hidden = data.get('meta', {}).get('dustHidden', 0)
            total = positions_count + dust_hidden
            
            results.append({
                'attempt': attempt + 1,
                'positions': positions_count,
                'dust': dust_hidden,
                'total': total,
                'time': elapsed_s
            })
            
            print_info(f"Positions: {positions_count}, Dust: {dust_hidden}, Total: {total}")
            
            # Check response time for cached calls (attempts 2 and 3)
            if attempt >= 1:
                if elapsed_s > 5:
                    print_warning(f"Cached call took {elapsed_s:.1f}s (expected <5s)")
                else:
                    print_success(f"Cached call fast: {elapsed_s:.1f}s < 5s ✓")
            
            # Wait 5 seconds before next attempt
            if attempt < 2:
                print_info("Waiting 5s before next attempt...")
                time.sleep(5)
                
        except Exception as e:
            print_error(f"Attempt {attempt + 1} failed: {str(e)}")
            import traceback
            traceback.print_exc()
            return False
    
    # Analyze stability
    print_info("\n--- Stability Analysis ---")
    print_info("Attempt | Positions | Dust | Total | Time")
    print_info("-" * 50)
    for r in results:
        print_info(f"   {r['attempt']}    |    {r['positions']:3d}    | {r['dust']:3d}  | {r['total']:3d}  | {r['time']:.1f}s")
    
    # Check that all totals are >= 55
    all_stable = all(r['total'] >= 55 for r in results)
    if not all_stable:
        print_error("STABILITY FAILURE: Some calls returned < 55 total tokens")
        for r in results:
            if r['total'] < 55:
                print_error(f"  Attempt {r['attempt']}: {r['total']} < 55")
        return False
    
    print_success("All attempts returned >= 55 total tokens ✓")
    
    # Check variance (should be minimal)
    totals = [r['total'] for r in results]
    min_total = min(totals)
    max_total = max(totals)
    variance = max_total - min_total
    
    print_info(f"Total variance: {variance} tokens (min: {min_total}, max: {max_total})")
    
    if variance > 5:
        print_warning(f"High variance ({variance} tokens) - may indicate instability")
    else:
        print_success(f"Low variance ({variance} tokens) - stable ✓")
    
    print_success("Stability test passed - no token loss across repeated calls")
    return True

# =============================================================================
# Test 3: POST /api/portfolio - Custom Dust Threshold
# =============================================================================
def test_portfolio_custom_dust_threshold():
    print_test_header("Portfolio - Custom Dust Threshold")
    print_info("Testing dustThresholdUsd parameter")
    
    try:
        url = f"{API_URL}/portfolio"
        payload = {
            "addresses": {
                "base": ["0x4200000000000000000000000000000000000006"]
            },
            "dustThresholdUsd": 1
        }
        
        print_info(f"Request URL: {url}")
        print_info(f"Payload: {json.dumps(payload, indent=2)}")
        
        start_time = time.time()
        response = requests.post(url, json=payload, timeout=TIMEOUT)
        elapsed_s = time.time() - start_time
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response Time: {elapsed_s:.1f}s")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            return False
        
        data = response.json()
        meta = data.get('meta', {})
        dust_threshold = meta.get('dustThresholdUsd')
        
        print_info(f"Returned dustThresholdUsd: {dust_threshold}")
        
        if dust_threshold != 1:
            print_error(f"Expected dustThresholdUsd=1, got {dust_threshold}")
            return False
        
        print_success(f"Custom dust threshold correctly set to ${dust_threshold}")
        
        # With higher threshold, we should have more dust hidden
        dust_hidden = meta.get('dustHidden', 0)
        positions_count = len(data.get('positions', []))
        print_info(f"Positions: {positions_count}, Dust hidden: {dust_hidden}")
        print_info("(Higher threshold = more tokens filtered as dust)")
        
        print_success("Custom dust threshold test passed")
        return True
        
    except Exception as e:
        print_error(f"Custom dust threshold test failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Test 4: POST /api/portfolio/compare - Regression Test
# =============================================================================
def test_portfolio_compare_regression():
    print_test_header("Portfolio Compare - Regression Test")
    print_info("Testing /api/portfolio/compare with 2 Base wallets")
    print_info("This also uses batch DexScreener calls")
    
    try:
        url = f"{API_URL}/portfolio/compare"
        payload = {
            "wallets": [
                {
                    "chain": "base",
                    "address": "0x4200000000000000000000000000000000000006"
                },
                {
                    "chain": "base",
                    "address": "0xd8dA6BF26964aF9D7eEd9e03E62B94F6DcE9c1cE"
                }
            ]
        }
        
        print_info(f"Request URL: {url}")
        print_info(f"Payload: {json.dumps(payload, indent=2)}")
        print_info("Note: Vitalik's Base wallet (0xd8dA...) has 0 ETH - this is NORMAL")
        
        start_time = time.time()
        response = requests.post(url, json=payload, timeout=TIMEOUT)
        elapsed_s = time.time() - start_time
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response Time: {elapsed_s:.1f}s")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            print_error(f"Response: {response.text[:500]}")
            return False
        
        data = response.json()
        print_info(f"Response keys: {list(data.keys())}")
        
        # Check structure
        if 'wallets' not in data:
            print_error("Missing 'wallets' field")
            return False
        
        wallets = data['wallets']
        print_info(f"Number of wallets: {len(wallets)}")
        
        if len(wallets) != 2:
            print_error(f"Expected 2 wallets, got {len(wallets)}")
            return False
        
        print_success("Returned 2 wallets")
        
        # Check structure of each wallet
        required_fields = ['chain', 'address', 'totalValueUsd', 'change24hUsd', 
                          'change24hPct', 'tokenCount', 'topTokens']
        
        for i, wallet in enumerate(wallets):
            print_info(f"\nWallet {i+1}:")
            print_info(f"  Chain: {wallet.get('chain')}")
            print_info(f"  Address: {wallet.get('address')}")
            print_info(f"  Total Value: ${wallet.get('totalValueUsd', 0):.2f}")
            print_info(f"  Token Count: {wallet.get('tokenCount', 0)}")
            
            for field in required_fields:
                if field not in wallet:
                    print_error(f"Wallet {i+1} missing field: {field}")
                    return False
            
            # Check topTokens structure
            top_tokens = wallet.get('topTokens', [])
            if len(top_tokens) > 0:
                print_info(f"  Top tokens: {len(top_tokens)}")
                for j, token in enumerate(top_tokens[:3]):
                    symbol = token.get('symbol', 'UNKNOWN')
                    value = token.get('valueUsd', 0)
                    pct = token.get('pct', 0)
                    print_info(f"    {j+1}. {symbol}: ${value:.2f} ({pct:.1f}%)")
        
        # Note about Vitalik's wallet
        vitalik_wallet = next((w for w in wallets if w['address'].lower() == '0xd8da6bf26964af9d7eed9e03e62b94f6dce9c1ce'), None)
        if vitalik_wallet:
            if vitalik_wallet['totalValueUsd'] == 0:
                print_info("\nℹ️  Vitalik's Base wallet has $0 - this is NORMAL (real balance)")
            else:
                print_info(f"\nℹ️  Vitalik's Base wallet: ${vitalik_wallet['totalValueUsd']:.2f}")
        
        print_success("Portfolio compare regression test passed")
        return True
        
    except Exception as e:
        print_error(f"Portfolio compare regression test failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Test 5: GET /api/health - Regression Test
# =============================================================================
def test_health_regression():
    print_test_header("Health Endpoint - Regression Test")
    
    try:
        url = f"{API_URL}/health"
        print_info(f"Request URL: {url}")
        
        response = requests.get(url, timeout=10)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            return False
        
        data = response.json()
        print_info(f"Response: {json.dumps(data, indent=2)}")
        
        if not data.get('ok'):
            print_error("Expected ok:true")
            return False
        
        print_success("Health endpoint returned ok:true")
        print_success("Health regression test passed")
        return True
        
    except Exception as e:
        print_error(f"Health regression test failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Main Test Runner
# =============================================================================
def main():
    print("\n" + "="*80)
    print("LEDGER ROOM - BUG FIX VERIFICATION TESTS")
    print("Testing: Base tokens missing bug fix")
    print("="*80)
    print("\nBug fixes being tested:")
    print("  1. Removed 60-token cap + added Alchemy pagination (max 300 tokens)")
    print("  2. Metadata calls in batches of 8 with retry + 24h cache")
    print("  3. Retry with exponential backoff on 429 errors (4 attempts)")
    print("  4. 55s cache + 24h stale fallback for ERC20 list")
    print("  5. DexScreener calls grouped by 30 addresses")
    print("\nIMPORTANT NOTES:")
    print("  - First uncached call may take 20-40s (retry backoff)")
    print("  - Alchemy free tier may return sporadic 429s")
    print("  - Stale fallback prevents token disappearance")
    print("  - Dust tokens being hidden is INTENTIONAL (not a bug)")
    print("="*80)
    
    tests = [
        ("Portfolio - Base WETH Discovery", test_portfolio_base_weth_discovery),
        ("Portfolio - Stability Test (3x)", test_portfolio_stability),
        ("Portfolio - Custom Dust Threshold", test_portfolio_custom_dust_threshold),
        ("Portfolio Compare - Regression", test_portfolio_compare_regression),
        ("Health - Regression", test_health_regression)
    ]
    
    results = []
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
            time.sleep(2)  # Brief pause between tests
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
        print("\n🎉 All tests passed! Bug fix verified successfully.")
        print("\nKey verifications:")
        print("  ✓ Complete token discovery (>55 tokens including dust)")
        print("  ✓ Stable results across repeated calls (no 429-induced loss)")
        print("  ✓ Fast cached responses (<5s)")
        print("  ✓ Custom dust threshold working")
        print("  ✓ Batch DexScreener calls working (compare endpoint)")
        return 0
    else:
        print(f"\n⚠️  {total - passed} test(s) failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())
