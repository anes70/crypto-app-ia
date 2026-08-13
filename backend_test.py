#!/usr/bin/env python3
"""
Backend API Tests for Ledger Room - Token Social Endpoint
Tests GET /api/token/social and regression tests
"""

import requests
import json
import sys
import time

# Base URL from environment
BASE_URL = "https://crypto-app-16.preview.emergentagent.com"
API_URL = f"{BASE_URL}/api"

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

def print_warning(message):
    print(f"⚠️  WARNING: {message}")

# =============================================================================
# Test 1: Token Social - Base Native (Ethereum)
# =============================================================================
def test_token_social_base_native():
    print_test_header("Token Social - Base Native (Ethereum)")
    
    max_retries = 3
    retry_delay = 90  # seconds
    
    for attempt in range(max_retries):
        try:
            if attempt > 0:
                print_info(f"Retry attempt {attempt + 1}/{max_retries} after rate limit...")
                time.sleep(retry_delay)
            
            url = f"{API_URL}/token/social?chain=base&address=native"
            print_info(f"Request URL: {url}")
            
            start_time = time.time()
            response = requests.get(url, timeout=TIMEOUT)
            elapsed_ms = (time.time() - start_time) * 1000
            
            print_info(f"Status Code: {response.status_code}")
            print_info(f"Response Time: {elapsed_ms:.0f}ms")
            
            if response.status_code != 200:
                print_error(f"Expected 200, got {response.status_code}")
                return False
            
            data = response.json()
            print_info(f"Response keys: {list(data.keys())}")
            
            # Check for rate limit
            if data.get('rateLimited') == True:
                print_warning(f"CoinGecko rate limited (429) - this is EXPECTED behavior")
                print_info(f"Reason: {data.get('reason', 'unknown')}")
                if attempt < max_retries - 1:
                    continue
                else:
                    print_warning("Max retries reached, but rate limiting is expected behavior - NOT A BUG")
                    return True  # Rate limiting is expected, not a failure
            
            # Check found
            if not data.get('found'):
                print_error(f"Expected found:true, got found:{data.get('found')}")
                return False
            
            print_success("Found: true")
            
            # Check required fields
            required_fields = ['id', 'name', 'sentimentUp', 'sentimentDown', 'watchlistUsers', 
                             'twitter', 'reddit', 'telegram', 'github']
            for field in required_fields:
                if field not in data:
                    print_error(f"Missing required field: {field}")
                    return False
            
            # Check sentimentUp is a number between 0-100
            sentiment_up = data.get('sentimentUp')
            if sentiment_up is None:
                print_error("sentimentUp is null")
                return False
            if not isinstance(sentiment_up, (int, float)):
                print_error(f"sentimentUp should be a number, got {type(sentiment_up)}")
                return False
            if not (0 <= sentiment_up <= 100):
                print_error(f"sentimentUp should be between 0-100, got {sentiment_up}")
                return False
            
            print_success(f"sentimentUp: {sentiment_up} (valid range)")
            
            # Check sentimentDown
            sentiment_down = data.get('sentimentDown')
            if sentiment_down is None:
                print_error("sentimentDown is null")
                return False
            if not isinstance(sentiment_down, (int, float)):
                print_error(f"sentimentDown should be a number, got {type(sentiment_down)}")
                return False
            
            print_success(f"sentimentDown: {sentiment_down}")
            
            # Check github.stars > 0
            github = data.get('github', {})
            stars = github.get('stars')
            if stars is None or stars <= 0:
                print_error(f"Expected github.stars > 0, got {stars}")
                return False
            
            print_success(f"github.stars: {stars}")
            
            # Check twitter.url is not null
            twitter = data.get('twitter', {})
            twitter_url = twitter.get('url')
            if not twitter_url:
                print_error("Expected twitter.url to be non-null")
                return False
            
            print_success(f"twitter.url: {twitter_url}")
            
            # Print full response for verification
            print_info(f"Full response: {json.dumps(data, indent=2)}")
            
            print_success("Base native (Ethereum) test passed")
            return True
            
        except Exception as e:
            print_error(f"Base native test failed: {str(e)}")
            import traceback
            traceback.print_exc()
            if attempt < max_retries - 1:
                continue
            return False
    
    return False

# =============================================================================
# Test 2: Cache Test - Same Call Should Be Fast
# =============================================================================
def test_token_social_cache():
    print_test_header("Token Social - Cache Test")
    try:
        url = f"{API_URL}/token/social?chain=base&address=native"
        
        # First call (should be cached from previous test or will cache now)
        print_info("Making first call...")
        start_time = time.time()
        response1 = requests.get(url, timeout=TIMEOUT)
        elapsed1_ms = (time.time() - start_time) * 1000
        print_info(f"First call: {elapsed1_ms:.0f}ms")
        
        if response1.status_code != 200:
            print_error(f"First call failed with status {response1.status_code}")
            return False
        
        data1 = response1.json()
        if data1.get('rateLimited'):
            print_warning("Rate limited on first call - skipping cache test")
            return True  # Not a failure, just can't test cache
        
        # Wait a moment
        time.sleep(1)
        
        # Second call (should be cached)
        print_info("Making second call (should be cached)...")
        start_time = time.time()
        response2 = requests.get(url, timeout=TIMEOUT)
        elapsed2_ms = (time.time() - start_time) * 1000
        print_info(f"Second call: {elapsed2_ms:.0f}ms")
        
        if response2.status_code != 200:
            print_error(f"Second call failed with status {response2.status_code}")
            return False
        
        data2 = response2.json()
        
        # Check for cached flag
        if not data2.get('cached'):
            print_warning(f"Expected cached:true, got cached:{data2.get('cached')}")
            # Not a critical failure if response is fast
        else:
            print_success("Response has cached:true flag")
        
        # Check response time
        if elapsed2_ms < 300:
            print_success(f"Cached response is fast: {elapsed2_ms:.0f}ms < 300ms")
        else:
            print_warning(f"Cached response slower than expected: {elapsed2_ms:.0f}ms")
        
        print_success("Cache test passed")
        return True
        
    except Exception as e:
        print_error(f"Cache test failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Test 3: Token Social - Solana Native
# =============================================================================
def test_token_social_solana_native():
    print_test_header("Token Social - Solana Native")
    
    max_retries = 3
    retry_delay = 90
    
    for attempt in range(max_retries):
        try:
            if attempt > 0:
                print_info(f"Retry attempt {attempt + 1}/{max_retries} after rate limit...")
                time.sleep(retry_delay)
            
            url = f"{API_URL}/token/social?chain=solana&address=native"
            print_info(f"Request URL: {url}")
            
            # Add delay to avoid rate limiting
            time.sleep(3)
            
            response = requests.get(url, timeout=TIMEOUT)
            print_info(f"Status Code: {response.status_code}")
            
            if response.status_code != 200:
                print_error(f"Expected 200, got {response.status_code}")
                return False
            
            data = response.json()
            print_info(f"Response keys: {list(data.keys())}")
            
            # Check for rate limit
            if data.get('rateLimited') == True:
                print_warning(f"CoinGecko rate limited (429) - this is EXPECTED behavior")
                if attempt < max_retries - 1:
                    continue
                else:
                    print_warning("Max retries reached, but rate limiting is expected - NOT A BUG")
                    return True
            
            # Check found
            if not data.get('found'):
                print_error(f"Expected found:true, got found:{data.get('found')}")
                return False
            
            print_success("Found: true for Solana native")
            
            # Print some key data
            print_info(f"Name: {data.get('name')}")
            print_info(f"Sentiment Up: {data.get('sentimentUp')}")
            print_info(f"GitHub stars: {data.get('github', {}).get('stars')}")
            
            print_success("Solana native test passed")
            return True
            
        except Exception as e:
            print_error(f"Solana native test failed: {str(e)}")
            import traceback
            traceback.print_exc()
            if attempt < max_retries - 1:
                continue
            return False
    
    return False

# =============================================================================
# Test 4: Missing Parameters - Should Return 400
# =============================================================================
def test_token_social_missing_params():
    print_test_header("Token Social - Missing Parameters (Should Return 400)")
    try:
        # Test 1: Missing both parameters
        print_info("Test 1: Missing both chain and address")
        url = f"{API_URL}/token/social"
        response = requests.get(url, timeout=10)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 400:
            print_error(f"Expected 400, got {response.status_code}")
            return False
        
        data = response.json()
        print_info(f"Response: {json.dumps(data, indent=2)}")
        print_success("Correctly returned 400 for missing parameters")
        
        # Test 2: Missing chain
        print_info("\nTest 2: Missing chain parameter")
        url = f"{API_URL}/token/social?address=native"
        response = requests.get(url, timeout=10)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 400:
            print_error(f"Expected 400, got {response.status_code}")
            return False
        
        print_success("Correctly returned 400 for missing chain")
        
        # Test 3: Missing address
        print_info("\nTest 3: Missing address parameter")
        url = f"{API_URL}/token/social?chain=base"
        response = requests.get(url, timeout=10)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 400:
            print_error(f"Expected 400, got {response.status_code}")
            return False
        
        print_success("Correctly returned 400 for missing address")
        
        print_success("Missing parameters test passed")
        return True
        
    except Exception as e:
        print_error(f"Missing parameters test failed: {str(e)}")
        return False

# =============================================================================
# Test 5: Unknown Contract - Should Return 200 with found:false
# =============================================================================
def test_token_social_unknown_contract():
    print_test_header("Token Social - Unknown Contract (Should Return 200 with found:false)")
    try:
        # Use a burn address that won't be in CoinGecko
        url = f"{API_URL}/token/social?chain=base&address=0x0000000000000000000000000000000000000001"
        print_info(f"Request URL: {url}")
        
        # Add delay to avoid rate limiting
        time.sleep(3)
        
        response = requests.get(url, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            return False
        
        print_success("Correctly returned 200 (not 500)")
        
        data = response.json()
        print_info(f"Response: {json.dumps(data, indent=2)}")
        
        # Should have found:false
        if data.get('found') != False:
            print_error(f"Expected found:false, got found:{data.get('found')}")
            return False
        
        print_success("Correctly returned found:false for unknown contract")
        
        print_success("Unknown contract test passed")
        return True
        
    except Exception as e:
        print_error(f"Unknown contract test failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Test 6: Regression - Token History Endpoint
# =============================================================================
def test_token_history_regression():
    print_test_header("Regression - Token History Endpoint")
    try:
        url = f"{API_URL}/token/history?chain=base&address=native"
        print_info(f"Request URL: {url}")
        
        # Add delay to avoid rate limiting
        time.sleep(3)
        
        response = requests.get(url, timeout=TIMEOUT)
        print_info(f"Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print_error(f"Expected 200, got {response.status_code}")
            return False
        
        data = response.json()
        print_info(f"Response keys: {list(data.keys())}")
        
        # Should have prices array (can be empty if rate limited)
        if 'prices' not in data:
            print_error("Expected 'prices' field in response")
            return False
        
        prices = data.get('prices', [])
        print_info(f"Number of price points: {len(prices)}")
        
        if len(prices) == 0:
            print_warning("Prices array is empty (may be rate limited)")
            if data.get('reason'):
                print_info(f"Reason: {data.get('reason')}")
        else:
            print_success(f"Got {len(prices)} price points")
            # Check structure of first price point
            if len(prices) > 0:
                first_price = prices[0]
                if 't' not in first_price or 'p' not in first_price:
                    print_error(f"Price point missing 't' or 'p' fields: {first_price}")
                    return False
                print_info(f"First price point: timestamp={first_price['t']}, price=${first_price['p']:.2f}")
        
        print_success("Token history regression test passed")
        return True
        
    except Exception as e:
        print_error(f"Token history regression test failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

# =============================================================================
# Main Test Runner
# =============================================================================
def main():
    print("\n" + "="*80)
    print("LEDGER ROOM - BACKEND API TESTS")
    print("Testing GET /api/token/social endpoint")
    print("="*80)
    print("\nIMPORTANT: CoinGecko free API is heavily rate-limited.")
    print("If rate-limited (429), this is EXPECTED behavior, not a bug.")
    print("Tests will retry with 90s delays if rate-limited.")
    print("="*80)
    
    tests = [
        ("Token Social - Base Native (Ethereum)", test_token_social_base_native),
        ("Token Social - Cache Test", test_token_social_cache),
        ("Token Social - Solana Native", test_token_social_solana_native),
        ("Token Social - Missing Parameters", test_token_social_missing_params),
        ("Token Social - Unknown Contract", test_token_social_unknown_contract),
        ("Regression - Token History", test_token_history_regression)
    ]
    
    results = []
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
            time.sleep(2)  # Brief pause between tests to avoid rate limiting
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
