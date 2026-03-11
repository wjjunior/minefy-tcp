import { gql } from '@apollo/client';

export const GET_TRIPS = gql`
  query GetTrips($input: TripsFilterInput!) {
    trips(input: $input) {
      items {
        id
        vehicleId
        vehiclePlate
        originGeofenceId
        originName
        originType
        destinationGeofenceId
        destinationName
        destinationType
        loadStartAt
        loadEndAt
        unloadStartAt
        unloadEndAt
        queueTimeSecs
        loadingTimeSecs
        travelTimeSecs
        totalCycleTimeSecs
        status
      }
      total
      unclassifiedCount
    }
  }
`;

export const GET_TRIPS_SANKEY = gql`
  query GetTripsSankey($input: TripsFilterInput!) {
    tripsSankey(input: $input) {
      flows {
        originGeofenceId
        originName
        destinationGeofenceId
        destinationName
        tripCount
        avgTravelTimeSecs
      }
      computedAt
      unclassifiedCount
    }
  }
`;
