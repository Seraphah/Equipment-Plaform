import NetInfo from '@react-native-community/netinfo';

export interface NetworkState {
  isConnected: boolean;
  connectionType: string;
  isInternetReachable: boolean;
}

export class NetworkService {
  private static listeners: ((state: NetworkState) => void)[] = [];
  private static currentState: NetworkState = {
    isConnected: false,
    connectionType: 'unknown',
    isInternetReachable: false,
  };

  static initialize(): void {
    NetInfo.addEventListener(state => {
      this.currentState = {
        isConnected: state.isConnected ?? false,
        connectionType: state.type,
        isInternetReachable: state.isInternetReachable ?? false,
      };

      this.listeners.forEach(listener => listener(this.currentState));
    });
  }

  static getCurrentState(): NetworkState {
    return this.currentState;
  }

  static addListener(listener: (state: NetworkState) => void): () => void {
    this.listeners.push(listener);

    // Return unsubscribe function
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  static isOnline(): boolean {
    return this.currentState.isConnected && this.currentState.isInternetReachable;
  }
}