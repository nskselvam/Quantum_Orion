#!/usr/bin/env python3
"""
Quantum Orion Django Comparison Client
Calls the /api/comparison/ endpoint and displays results
"""

import requests
import json
import sys

BASE_URL = "http://127.0.0.1:8000"

def call_comparison(num_vehicles=20, origin=None, destination=None):
    """Call Django comparison endpoint."""
    
    payload = {"num_vehicles": num_vehicles}
    
    if origin:
        payload["origin"] = origin
    if destination:
        payload["destination"] = destination
    
    print(f"\n📡 Calling {BASE_URL}/api/comparison/...")
    print(f"📦 Payload: {json.dumps(payload, indent=2)}\n")
    
    try:
        response = requests.post(
            f"{BASE_URL}/api/comparison/",
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        response.raise_for_status()
    except requests.exceptions.ConnectionError:
        print(f"❌ ERROR: Cannot connect to {BASE_URL}")
        print("Make sure Django server is running: python manage.py runserver 0.0.0.0:8000")
        sys.exit(1)
    except Exception as e:
        print(f"❌ ERROR: {e}")
        sys.exit(1)
    
    return response.json()


def display_results(data):
    """Display formatted results."""
    
    comp = data['comparison']
    
    print("\n" + "="*95)
    print("DJANGO COMPARISON RESULTS - QUANTUM ORION HACKATHON")
    print("="*95)
    print(f"\nTimestamp: {data['timestamp']}")
    print(f"Vehicles: {comp['num_vehicles']}")
    
    # Rankings table
    print("\n" + "-"*95)
    print("RANKINGS & METRICS")
    print("-"*95)
    print(f"{'Rank':<6} {'Mode':<12} {'Efficiency':<14} {'Travel (s)':<14} {'Congestion':<14} {'CO2 (kg)':<12}")
    print("-"*95)
    
    modes = {r['mode']: r for r in comp['results']}
    rankings = comp['rankings']
    
    for rank in sorted(rankings.keys(), key=lambda x: int(x)):
        mode = rankings[rank]
        if mode in modes:
            r = modes[mode]
            m = r['metrics']
            medal = "🥇" if rank == "1" else ("🥈" if rank == "2" else "🥉")
            print(f"{medal} #{rank:<4} {mode:<12} {m['efficiency_score']:<14.1%} {m['total_travel_time_seconds']:<14.1f} {m['average_congestion_score']:<14.4f} {m['total_emissions_co2_kg']:<12.3f}")
    
    # Detailed breakdown
    print("\n" + "-"*95)
    print("DETAILED BREAKDOWN")
    print("-"*95)
    
    for mode in ['classical', 'quantum', 'hybrid']:
        if mode in modes:
            r = modes[mode]
            m = r['metrics']
            print(f"\n📊 {mode.upper()} (Rank #{r['rank']})")
            print(f"   Distance: {m['total_distance_meters']:>10.1f}m  |  Route Score: {m['average_route_score']:.4f}")
            print(f"   Time: {m['total_travel_time_seconds']:>10.1f}s  |  Delay: {m['average_delay_minutes']:.2f} min/vehicle")
            print(f"   Efficiency: {m['efficiency_score']:>8.1%}  |  Vehicles: {len(r['vehicle_routes'])}")
            
            # Sample vehicles
            print(f"\n   Sample (5 of {len(r['vehicle_routes'])} vehicles):")
            print(f"   {'ID':<5} {'Distance':<12} {'Time':<10} {'Congestion':<12} {'CO2':<10}")
            for v in r['vehicle_routes'][:5]:
                print(f"   {v['vehicle_id']:<5} {v['distance_meters']:>10.1f}m {v['travel_time_seconds']:>8.1f}s {v['congestion_score']:>11.4f} {v['emission_co2_kg']:>8.3f}kg")
    
    # Recommendation
    print("\n" + "="*95)
    print("RECOMMENDATION")
    print("="*95)
    
    rec = comp['recommendation']
    print(f"\n🏆 WINNER: {rec['winner'].upper()}")
    print(f"\nReason: {rec['reason']}")
    print(f"\nKey Metrics:")
    for metric, value in rec['key_metrics'].items():
        print(f"  ✓ {metric}: {value}")
    
    # Advantages
    if 'hybrid_advantages' in comp:
        adv = comp['hybrid_advantages']
        print(f"\n{'-'*95}")
        print("HYBRID ADVANTAGES")
        print(f"{'-'*95}")
        
        print(f"\nvs Classical:")
        for key, value in adv['vs_classical'].items():
            if isinstance(value, (int, float)):
                print(f"  ➤ {key}: {value:.2f}")
            else:
                print(f"  ➤ {key}: {value}")
        
        print(f"\nvs Quantum:")
        for key, value in adv['vs_quantum'].items():
            print(f"  ➤ {key}: {value}")
    
    print("\n" + "="*95)
    print("✅ Comparison completed successfully via Django API")
    print("="*95 + "\n")


def save_to_file(data, filename="django_comparison_results.json"):
    """Save results to JSON file."""
    with open(filename, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"\n💾 Results saved to: {filename}")


if __name__ == '__main__':
    # Parse arguments
    num_vehicles = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    
    # Call endpoint
    results = call_comparison(num_vehicles=num_vehicles)
    
    # Display results
    display_results(results)
    
    # Save to file
    save_to_file(results, f"django_comparison_20vehicles.json")
    
    # Return success
    sys.exit(0)
