// Multilingual name object from ODPT API
export interface MultiLanguageName {
  ja?: string;
  en?: string;
  ko?: string;
  "zh-Hans"?: string;
  "zh-Hant"?: string;
  "ja-Hrkt"?: string;
}

// odpt:Station
export interface Station {
  "@id": string;
  "@type": "odpt:Station";
  "dc:title": string;
  "odpt:stationTitle"?: MultiLanguageName;
  "odpt:operator": string;
  "odpt:railway": string;
  "odpt:stationCode"?: string;
  "odpt:connectingRailway"?: string[];
  "geo:lat"?: number;
  "geo:long"?: number;
  "odpt:passengerSurvey"?: string[];
  "owl:sameAs": string;
}

// odpt:Railway
export interface Railway {
  "@id": string;
  "@type": "odpt:Railway";
  "dc:title": string;
  "odpt:railwayTitle"?: MultiLanguageName;
  "odpt:operator": string;
  "odpt:lineCode"?: string;
  "odpt:color"?: string;
  "odpt:stationOrder": StationOrder[];
  "owl:sameAs": string;
}

export interface StationOrder {
  "odpt:station": string;
  "odpt:index": number;
  "odpt:stationTitle"?: MultiLanguageName;
}

// odpt:StationTimetable
export interface StationTimetable {
  "@id": string;
  "@type": "odpt:StationTimetable";
  "dc:date"?: string;
  "odpt:operator": string;
  "odpt:railway": string;
  "odpt:station": string;
  "odpt:railDirection": string;
  "odpt:stationTimetableObject": TimetableEntry[];
  "odpt:calendar"?: string;
  "owl:sameAs": string;
}

export interface TimetableEntry {
  "odpt:departureTime": string;
  "odpt:destinationStation"?: string[];
  "odpt:trainType"?: string;
  "odpt:isLast"?: boolean;
  "odpt:isOrigin"?: boolean;
  "odpt:note"?: MultiLanguageName;
}

// odpt:Train (real-time)
export interface Train {
  "@id": string;
  "@type": "odpt:Train";
  "dc:date": string;
  "odpt:operator": string;
  "odpt:railway": string;
  "odpt:trainNumber": string;
  "odpt:trainType"?: string;
  "odpt:railDirection"?: string;
  "odpt:fromStation"?: string;
  "odpt:toStation"?: string;
  "odpt:destinationStation"?: string[];
  "odpt:delay"?: number;
  "owl:sameAs": string;
}

// odpt:TrainInformation
export interface TrainInformation {
  "@id": string;
  "@type": "odpt:TrainInformation";
  "dc:date": string;
  "odpt:operator": string;
  "odpt:railway"?: string;
  "odpt:timeOfOrigin"?: string;
  "odpt:trainInformationText"?: MultiLanguageName;
  "odpt:trainInformationStatus"?: MultiLanguageName;
  "odpt:trainInformationCause"?: MultiLanguageName;
  "odpt:railDirection"?: string;
  "odpt:transferRailway"?: string[];
  "odpt:resumeEstimate"?: string;
  "owl:sameAs": string;
}

// odpt:RailwayFare
export interface RailwayFare {
  "@id": string;
  "@type": "odpt:RailwayFare";
  "odpt:operator": string;
  "odpt:fromStation": string;
  "odpt:toStation": string;
  "odpt:ticketFare": number;
  "odpt:icCardFare"?: number;
  "odpt:childTicketFare"?: number;
  "odpt:childIcCardFare"?: number;
  "owl:sameAs": string;
}

// odpt:TrainType
export interface TrainType {
  "@id": string;
  "@type": "odpt:TrainType";
  "dc:title": string;
  "odpt:trainTypeTitle"?: MultiLanguageName;
  "odpt:operator": string;
  "owl:sameAs": string;
}

// odpt:RailDirection
export interface RailDirection {
  "@id": string;
  "@type": "odpt:RailDirection";
  "dc:title": string;
  "odpt:railDirectionTitle"?: MultiLanguageName;
  "odpt:operator": string;
  "owl:sameAs": string;
}

// odpt:PassengerSurvey
export interface PassengerSurvey {
  "@id": string;
  "@type": "odpt:PassengerSurvey";
  "odpt:operator": string;
  "odpt:station": string[];
  "odpt:surveyYear": number;
  "odpt:passengerJourneys": number;
  "owl:sameAs": string;
}

// Internal types for station search
export interface StationIndexEntry {
  id: string;
  nameJa: string;
  nameEn: string;
  nameHiragana: string;
  railway: string;
  operator: string;
  lat?: number;
  lng?: number;
  connectingRailways: string[];
}

export interface StationMatch {
  station: StationIndexEntry;
  score: number;
}
